// Coordinates are in the original 1536 × 1024 prop image. The hinge plate
// stays attached to the base while the striped stick rotates behind it.
export default function Slate({ scene }: { scene: string }) {
  return (
    <svg
      className="prop"
      aria-hidden="true"
      viewBox="0 0 1536 1024"
      stroke="none"
    >
      <defs>
        <image id="boardPhoto" href="/board.webp" width="1536" height="1024" />
        <clipPath id="stick">
          <path d="M135 0H1536V175L299 257H135Z" />
        </clipPath>
        <clipPath id="body">
          <path d="M0 258H1536V1024H0Z" />
        </clipPath>
        <clipPath id="hinge">
          <path d="M90 196 Q90 145 143 145 H162 Q180 145 195 161 L303 266 Q319 280 319 308 V322 Q319 355 279 355 H90Z" />
        </clipPath>
      </defs>
      <g className="lever">
        <use href="#boardPhoto" clipPath="url(#stick)" />
      </g>
      <use href="#boardPhoto" clipPath="url(#body)" />
      <use href="#boardPhoto" clipPath="url(#hinge)" />
      {scene !== "01" && (
        <g>
          <rect
            x="536"
            y="801"
            width="445"
            height="150"
            fill="#151515"
            rx="6"
          />
          <text
            x="758"
            y="930"
            fontFamily="Georgia, serif"
            fontStyle="italic"
            fontSize={Math.min(144, 620 / scene.length)}
            textAnchor="middle"
            fill="#fffaf3"
          >
            {scene}
          </text>
        </g>
      )}
    </svg>
  );
}
