import { fetchPackageGraphData } from "@/utils/graph_queries";
import React from "react";
import PackageGenericSelector, {
  PackageSelectorOption,
} from "@/components/packages/packageGenericSelector";
import { VersionQueryVersion } from "@/components/packages/packageNameSelect";
import { GraphDataWithMetadata } from "@/components/graph/types";
import { usePackageData } from "@/store/packageDataContext";

type PackageNamespaceQuerySpec = {
  type: string;
  name: string;
  namespace: string;
  version: string;
  qualifiers: PackageNamespaceQueryQualifier[];
  matchOnlyEmptyQualifiers: boolean;
};

type PackageNamespaceQueryQualifier = {
  __typename?: "PackageQualifier";
  key: string;
  value: string;
};

const PackageVersionSelect = ({
  label,
  options,
  setGraphDataFunc,
  packageType,
  packageNamespace,
  packageName,
  ...rest
}: {
  label: string;
  options: PackageSelectorOption<VersionQueryVersion>[];
  setGraphDataFunc: (data: GraphDataWithMetadata) => void;
  packageType: string;
  packageNamespace: string;
  packageName: string;
  disabled?: boolean;
}) => {
  const { setPkgContext, setPkgID, setPackageName, setPkgType, setPkgVersion } =
    usePackageData();
  const onSelectPackageVersion = (option: VersionQueryVersion | null) => {
    if (!option) {
      fetchPackageGraphData(
        {
          type: packageType,
          namespace: packageNamespace,
          name: packageName,
        },
        true
      ).then(({ pkg, graphData }) => {
        if (pkg) {
          setPkgContext(pkg);
          setPkgID(pkg.namespaces[0]?.names[0]?.id ?? pkg.id);
          setPackageName(pkg.namespaces[0]?.names[0]?.name ?? packageName);
          setPkgType(pkg.type);
          setPkgVersion("");
        }
        setGraphDataFunc(graphData);
      });
      return;
    }

    let specVersion;
    let specQualifiers: {
      __typename?: "PackageQualifier";
      key: string;
      value: string;
    }[];
    let specMatchOnlyEmptyQualifiers = false;

    if (option.version != "") {
      specVersion = option.version;
    }

    if (option.qualifiers.length > 0) {
      specQualifiers = option.qualifiers;
    } else {
      specMatchOnlyEmptyQualifiers = true;
    }

    const spec: PackageNamespaceQuerySpec = {
      type: packageType,
      name: packageName,
      namespace: packageNamespace,
      version: specVersion,
      qualifiers: specQualifiers,
      matchOnlyEmptyQualifiers: specMatchOnlyEmptyQualifiers,
    };

    fetchPackageGraphData(spec, false).then(({ pkg, graphData }) => {
      if (pkg) {
        const pkgID = pkg.namespaces[0].names[0].versions[0].id;
        const pkgName = pkg.namespaces[0].names[0].name;
        const pkgType = pkg.type;
        const pkgVersion = pkg.namespaces[0].names[0].versions[0].version;

        setPkgContext(pkg);
        setPkgID(pkgID);
        setPackageName(pkgName);
        setPkgType(pkgType);
        setPkgVersion(pkgVersion);
      }
      setGraphDataFunc(graphData);
    });
  };

  const versionOptions: PackageSelectorOption<VersionQueryVersion | null>[] =
    options && options.length > 0
      ? [{ label: "All versions (optional)", value: null }, ...options]
      : [];

  return (
    <PackageGenericSelector
      label={label}
      options={versionOptions}
      onSelect={onSelectPackageVersion}
      {...rest}
    />
  );
};

export default PackageVersionSelect;
