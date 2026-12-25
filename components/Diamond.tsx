import type { Slot } from "@/lib/config";

const POS: Record<string, [number, number]> = { "1B": [270, 130], "2B": [150, 20], "3B": [30, 130], HR: [150, 240] };

export function colorFor(pts: number): string {
  return pts === 100 ? "#3ccf8e" : pts >= 25 ? "#e8b84a" : pts > 0 ? "#6b8fd6" : "#3a3f47";
}

/** names: last name per picked slot. scores: points per slot once scored. */
export default function Diamond({ names, scores }: { names: Partial<Record<Slot, string>>; scores?: Partial<Record<Slot, number>> }) {
  return (
    <svg viewBox="0 0 300 260" role="img" aria-label="Diamond showing your picks">
      <polygon points="150,20 270,130 150,240 30,130" fill="#173225" stroke="#2c5a43" strokeWidth="2" />
      <polygon points="150,70 215,130 150,190 85,130" fill="#5a3a26" opacity=".55" />
      <line x1="150" y1="240" x2="270" y2="130" stroke="#e9ecef" strokeOpacity=".35" strokeWidth="2" />
      <line x1="150" y1="240" x2="30" y2="130" stroke="#e9ecef" strokeOpacity=".35" strokeWidth="2" />
      {(["1B", "2B", "3B", "HR"] as const).map((k) => {
        const [x, y] = POS[k];
        const nm = names[k];
        let fill = nm ? "#e0643a" : "#e9ecef";
        let op = nm ? 1 : 0.25;
        if (scores) { fill = scores[k] == null ? "#3a3f47" : colorFor(scores[k]!); op = 1; }
        // HR sits at the bottom edge, so its label goes above the plate with room for the name
        const ly = k === "2B" ? y + 38 : k === "HR" ? y - 44 : y + 34;
        return (
          <g key={k}>
            {k === "HR" ? (
              <polygon className="base" points={`${x - 14},${y - 14} ${x + 14},${y - 14} ${x + 14},${y} ${x},${y + 12} ${x - 14},${y}`} fill={fill} opacity={op} />
            ) : (
              <rect className="base" x={x - 13} y={y - 13} width="26" height="26" transform={`rotate(45 ${x} ${y})`} fill={fill} opacity={op} />
            )}
            <text x={x} y={ly} textAnchor="middle" fill="#eef1f4" fontFamily="Barlow Condensed,sans-serif" fontWeight="800" fontSize="20">{k}</text>
            {nm && <text x={x} y={ly + 18} textAnchor="middle" fill="#8d95a1" fontFamily="Inter,sans-serif" fontSize="12">{nm}</text>}
          </g>
        );
      })}
    </svg>
  );
}
