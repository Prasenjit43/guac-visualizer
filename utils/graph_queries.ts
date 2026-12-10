import client from "@/apollo/client";
import {
  AllPkgTreeFragment,
  NeighborsDocument,
  NodeDocument,
  PackagesDocument,
} from "@/gql/__generated__/graphql";
import { GuacGraphData, ParseNode } from "@/utils/ggraph";
import { NodeFragment } from "@/gql/types/nodeFragment";
import { GraphDataWithMetadata } from "@/components/graph/types";

export async function fetchNeighbors(id: string) {
  const res = await client.query({
    query: NeighborsDocument,
    variables: {
      node: id,
      usingOnly: [],
    },
  });

  return res.data.neighbors;
}

export async function GetNodeById(id: string) {
  const res = await client.query({
    query: NodeDocument,
    variables: {
      node: id
    },
  });
  return res.data;
}

export function parseAndFilterGraph(
  graphData: GraphDataWithMetadata,
  parsedNode: GuacGraphData
) {
  const uniqueNodeIds = new Set(graphData.nodes.map((node) => node.id));
  const uniqueLinkKeys = new Set(
    graphData.links.map((link) => `${link.source}-${link.target}-${link.label}`)
  );
  const linkKey = (link: any) => `${link.source}-${link.target}-${link.label}`;

  const uniqueNodes = parsedNode.nodes.filter(
    (node) => !uniqueNodeIds.has(node.data.id)
  );

  const uniqueEdges = parsedNode.edges.filter(
    (edge) => !uniqueLinkKeys.has(linkKey(edge.data.id))
  );

  uniqueNodes.forEach((n) => {
    graphData.nodes.push(n.data);
  });

  uniqueEdges.forEach((n) => {
    graphData.links.push(n.data);
  });
}

export async function fetchPackageGraphData(
  filter: {
    type: string;
    namespace: string;
    name: string;
    version?: string;
    qualifiers?: { __typename?: "PackageQualifier"; key: string; value: string }[];
    matchOnlyEmptyQualifiers?: boolean;
  },
  includeVersionNeighbors = false
): Promise<{ pkg: AllPkgTreeFragment | null; graphData: GraphDataWithMetadata }> {
  const res = await client.query({
    query: PackagesDocument,
    variables: { filter },
    fetchPolicy: "no-cache",
  });

  const pkg = (res.data.packages?.[0] as AllPkgTreeFragment) ?? null;
  const graphData: GraphDataWithMetadata = { nodes: [], links: [] };
  if (!pkg) {
    return { pkg: null, graphData };
  }

  const parsedPkg = ParseNode(pkg);
  if (parsedPkg) {
    parseAndFilterGraph(graphData, parsedPkg);
  }

  const neighborNodeIds = [pkg.id];
  if (includeVersionNeighbors) {
    const versions = pkg.namespaces?.[0]?.names?.[0]?.versions ?? [];
    versions.forEach((v) => {
      if (v.id) neighborNodeIds.push(v.id);
    });
  }

  const neighborLists = await Promise.all(
    neighborNodeIds.map((id) => fetchNeighbors(id))
  );

  neighborLists.flat().forEach((neighbor) => {
    const parsedNeighbor = ParseNode(neighbor as NodeFragment);
    if (parsedNeighbor) {
      parseAndFilterGraph(graphData, parsedNeighbor);
    }
  });

  return { pkg, graphData };
}
