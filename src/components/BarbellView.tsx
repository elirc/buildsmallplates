/**
 * Side-view barbell rendering — the signature moment of the app.
 * Draws the actual plates for the current value, color-coded by convention.
 */
import React from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useTheme } from '../design/theme';

export function BarbellView({
  perSide,
  width = 320,
  height = 96,
}: {
  /** Plates on one side, heaviest first (kg values). */
  perSide: number[];
  width?: number;
  height?: number;
}) {
  const t = useTheme();
  const midY = height / 2;
  const barH = 6;
  const sleeveH = 12;
  const maxPlateH = height - 8;
  const minPlateH = height * 0.3;
  const plateW = 11;
  const plateGap = 2;
  const collarW = 6;

  // Mirror the loaded side so both ends match visually.
  const maxKg = 25;
  const plateH = (kg: number) =>
    Math.max(minPlateH, Math.min(maxPlateH, minPlateH + (maxPlateH - minPlateH) * (kg / maxKg)));

  const stackW = perSide.length * (plateW + plateGap);
  const sleeveLen = Math.max(stackW + 18, 56);
  const center = width / 2;

  const renderSide = (dir: 1 | -1) => {
    const sleeveStart = center + dir * (width * 0.18);
    const elements: React.ReactElement[] = [];
    // sleeve
    elements.push(
      <Rect
        key={`sleeve-${dir}`}
        x={dir === 1 ? sleeveStart : sleeveStart - sleeveLen}
        y={midY - sleeveH / 2}
        width={sleeveLen}
        height={sleeveH}
        rx={3}
        fill={t.dark ? '#3A3A40' : '#B9BdC6'}
      />,
    );
    // collar
    elements.push(
      <Rect
        key={`collar-${dir}`}
        x={dir === 1 ? sleeveStart : sleeveStart - collarW}
        y={midY - sleeveH}
        width={collarW}
        height={sleeveH * 2}
        rx={2}
        fill={t.dark ? '#4A4A52' : '#9AA0AB'}
      />,
    );
    perSide.forEach((kg, i) => {
      const h = plateH(kg);
      const x =
        dir === 1
          ? sleeveStart + collarW + 2 + i * (plateW + plateGap)
          : sleeveStart - collarW - 2 - (i + 1) * (plateW + plateGap) + plateGap;
      elements.push(
        <Rect
          key={`p-${dir}-${i}`}
          x={x}
          y={midY - h / 2}
          width={plateW}
          height={h}
          rx={3}
          fill={t.plateColor(kg)}
          stroke={t.dark ? '#00000055' : '#00000022'}
          strokeWidth={1}
        />,
      );
    });
    return elements;
  };

  return (
    <View accessible accessibilityLabel={`Bar loaded with ${perSide.length ? perSide.map((p) => `${p} kilo`).join(', ') + ' per side' : 'no plates'}`}>
      <Svg width={width} height={height}>
        {/* bar shaft */}
        <Rect
          x={0}
          y={midY - barH / 2}
          width={width}
          height={barH}
          rx={2}
          fill={t.dark ? '#55555E' : '#8A909B'}
        />
        {renderSide(1)}
        {renderSide(-1)}
      </Svg>
    </View>
  );
}
