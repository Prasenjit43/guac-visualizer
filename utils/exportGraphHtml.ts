import { GraphDataWithMetadata } from "@/components/graph/types";

type SerializableNode = {
  id: string | number;
  label: string;
  type: string;
  x?: number;
  y?: number;
};

type SerializableLink = {
  source: string | number;
  target: string | number;
  label?: string;
};

function sanitizeGraphData(graphData: GraphDataWithMetadata): {
  nodes: SerializableNode[];
  links: SerializableLink[];
} {
  const nodes: SerializableNode[] = (graphData.nodes ?? []).map((n: any) => ({
    id: n.id,
    label: n.label ?? String(n.id),
    type: n.type ?? "Unknown",
    ...(typeof n.x === "number" && Number.isFinite(n.x) ? { x: n.x } : {}),
    ...(typeof n.y === "number" && Number.isFinite(n.y) ? { y: n.y } : {}),
  }));

  const links: SerializableLink[] = (graphData.links ?? []).map((l: any) => ({
    source: typeof l.source === "object" && l.source !== null ? l.source.id : l.source,
    target: typeof l.target === "object" && l.target !== null ? l.target.id : l.target,
    ...(l.label ? { label: String(l.label) } : {}),
  }));

  return { nodes, links };
}

export function buildDirectedGraphHtml(graphData: GraphDataWithMetadata): string {
  const payload = JSON.stringify(sanitizeGraphData(graphData)).replace(
    /</g,
    "\\u003c"
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>GUAC Directed Graph</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: system-ui, -apple-system, sans-serif; background: #e7e5e4; overflow: hidden; }
    canvas { display: block; width: 100vw; height: 100vh; cursor: grab; }
    canvas:active { cursor: grabbing; }
    #info {
      position: fixed; top: 12px; left: 12px; background: rgba(255,255,255,0.92);
      border: 1px solid #d6d3d1; border-radius: 6px; padding: 10px 14px;
      font-size: 12px; color: #1c1917; max-width: 340px; box-shadow: 0 2px 8px rgba(0,0,0,0.12);
    }
    #info h3 { font-size: 13px; margin-bottom: 4px; }
    #details { margin-top: 6px; color: #44403c; word-break: break-all; }
  </style>
</head>
<body>
  <div id="info">
    <h3>GUAC Directed Graph</h3>
    <div>Drag nodes, scroll to zoom, drag background to pan. Click a node for details.</div>
    <div id="details"></div>
  </div>
  <canvas id="graph"></canvas>
  <script>
    const data = ${payload};
    const canvas = document.getElementById("graph");
    const ctx = canvas.getContext("2d");
    const details = document.getElementById("details");

    let width = window.innerWidth;
    let height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;

    const nodes = data.nodes.map((n, i) => ({
      ...n,
      x: typeof n.x === "number" ? n.x : Math.cos((i / Math.max(data.nodes.length, 1)) * Math.PI * 2) * 140,
      y: typeof n.y === "number" ? n.y : Math.sin((i / Math.max(data.nodes.length, 1)) * Math.PI * 2) * 140,
    }));
    const nodeById = new Map(nodes.map((n) => [n.id, n]));
    const links = data.links
      .map((l) => ({ ...l, sourceNode: nodeById.get(l.source), targetNode: nodeById.get(l.target) }))
      .filter((l) => l.sourceNode && l.targetNode);

    // Center camera on existing node bounding box
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    nodes.forEach((n) => {
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.y > maxY) maxY = n.y;
    });
    const spanX = Math.max(maxX - minX, 1);
    const spanY = Math.max(maxY - minY, 1);
    let scale = nodes.length ? Math.min((width * 0.75) / spanX, (height * 0.75) / spanY, 2.5) : 1;
    if (!Number.isFinite(scale) || scale <= 0) scale = 1;
    let offsetX = width / 2 - ((minX + maxX) / 2 || 0) * scale;
    let offsetY = height / 2 - ((minY + maxY) / 2 || 0) * scale;

    function getNodeColor(type) {
      switch (type) {
        case "PackageType": return "teal";
        case "PackageName": return "#7D0541";
        case "PackageVersion": return "#1c1917";
        case "PackageNamespace": return "DarkOrchid";
        case "IsOccurrence": return "Goldenrod";
        case "HasSlsa": return "DarkTurquoise";
        case "Builder": return "RebeccaPurple";
        case "Vulnerability": return "Brown";
        case "VulnerabilityID": return "darkorange";
        case "VulnEqual": return "DarkMagenta";
        case "CertifyLegal":
        case "License": return "DarkOliveGreen";
        case "IsDependency": return "hotpink";
        case "CertifyVuln": return "tomato";
        case "NoVuln": return "green";
        case "Artifact": return "Coral";
        case "HasSourceAt": return "#C4AEAD";
        case "SourceType": return "#997070";
        case "SourceName": return "SandyBrown";
        case "SourceNamespace": return "#C48189";
        case "CertifyScorecard": return "#7E354D";
        default: return "blue";
      }
    }

    function drawNode(n) {
      ctx.save();
      ctx.fillStyle = getNodeColor(n.type);
      ctx.shadowColor = "rgba(0, 0, 0, 0.3)";
      ctx.shadowBlur = 3;
      if (n.type === "PackageType") {
        ctx.fillRect(n.x - 6, n.y - 4, 12, 8);
      } else if (n.type === "PackageVersion" || n.type === "IsOccurrence") {
        ctx.fillRect(n.x - 5, n.y - 5, 10, 10);
      } else if (n.type === "Vulnerability" || n.type === "IsDependency") {
        ctx.beginPath();
        ctx.moveTo(n.x, n.y - 6);
        ctx.lineTo(n.x - 6, n.y + 6);
        ctx.lineTo(n.x + 6, n.y + 6);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(n.x, n.y, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#1c1917";
      ctx.font = "10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(n.label || String(n.id), n.x, n.y + 15);
      ctx.restore();
    }

    function drawArrow(l) {
      const s = l.sourceNode;
      const t = l.targetNode;
      const dx = t.x - s.x;
      const dy = t.y - s.y;
      const dist = Math.hypot(dx, dy) || 1;
      const angle = Math.atan2(dy, dx);
      const endX = t.x - (dx / dist) * 8;
      const endY = t.y - (dy / dist) * 8;

      ctx.save();
      ctx.strokeStyle = "rgba(100, 100, 100, 0.6)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      const headLen = 7;
      ctx.fillStyle = "rgba(80, 80, 80, 0.85)";
      ctx.beginPath();
      ctx.moveTo(endX, endY);
      ctx.lineTo(endX - headLen * Math.cos(angle - Math.PI / 6), endY - headLen * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(endX - headLen * Math.cos(angle + Math.PI / 6), endY - headLen * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();

      if (l.label) {
        ctx.fillStyle = "#57534e";
        ctx.font = "8px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(l.label, (s.x + t.x) / 2, (s.y + t.y) / 2 - 3);
      }
      ctx.restore();
    }

    function render() {
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);
      links.forEach(drawArrow);
      nodes.forEach(drawNode);
      ctx.restore();
    }

    function screenToWorld(sx, sy) {
      return { x: (sx - offsetX) / scale, y: (sy - offsetY) / scale };
    }

    function findNodeAt(wx, wy) {
      const r = 10 / Math.max(scale, 0.5);
      for (let i = nodes.length - 1; i >= 0; i--) {
        const n = nodes[i];
        if (Math.hypot(n.x - wx, n.y - wy) <= r) return n;
      }
      return null;
    }

    let draggingNode = null;
    let panning = false;
    let lastX = 0;
    let lastY = 0;

    canvas.addEventListener("mousedown", (e) => {
      const world = screenToWorld(e.clientX, e.clientY);
      const hit = findNodeAt(world.x, world.y);
      if (hit) {
        draggingNode = hit;
        details.textContent = hit.type + ": " + (hit.label || hit.id) + " (id: " + hit.id + ")";
      } else {
        panning = true;
      }
      lastX = e.clientX;
      lastY = e.clientY;
    });

    window.addEventListener("mousemove", (e) => {
      if (draggingNode) {
        const world = screenToWorld(e.clientX, e.clientY);
        draggingNode.x = world.x;
        draggingNode.y = world.y;
        render();
      } else if (panning) {
        offsetX += e.clientX - lastX;
        offsetY += e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        render();
      }
    });

    window.addEventListener("mouseup", () => {
      draggingNode = null;
      panning = false;
    });

    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const world = screenToWorld(e.clientX, e.clientY);
      scale *= factor;
      offsetX = e.clientX - world.x * scale;
      offsetY = e.clientY - world.y * scale;
      render();
    }, { passive: false });

    window.addEventListener("resize", () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
      render();
    });

    render();
  </script>
</body>
</html>`;
}

export function downloadDirectedGraphHtml(
  graphData: GraphDataWithMetadata,
  filename = "guac-directed-graph.html"
) {
  const html = buildDirectedGraphHtml(graphData);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
