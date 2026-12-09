import { memo } from "react";
import Svg, { Line, Rect, Text as SvgText } from "react-native-svg";
import { colors, fonts } from "../theme";
type Day = { day: string; done: number };
export const CompletionChart = memo(function CompletionChart({
  days,
}: {
  days: Day[];
}) {
  const max = Math.max(0, ...days.map((day) => day.done));
  const step = Math.max(1, Math.ceil(max / 4));
  const ceiling = Math.max(
    1,
    (Math.ceil(max / step) + (max > 0 ? 1 : 0)) * step,
  );
  const left = 28,
    right = 348,
    bottom = 158,
    top = 22;
  const slot = (right - left) / Math.max(1, days.length);
  const ticks = Array.from(
    { length: Math.floor(ceiling / step) + 1 },
    (_, index) => index * step,
  );
  return (
    <Svg
      width="100%"
      height={192}
      viewBox="0 0 360 192"
      accessible
      accessibilityLabel={
        "Tasks completed by day: " +
        days.map((day) => `${day.day}: ${day.done}`).join(", ")
      }
    >
      {ticks.map((value) => {
        const y = bottom - (value / ceiling) * (bottom - top);
        return (
          <Line
            key={value}
            x1={left}
            x2={right}
            y1={y}
            y2={y}
            stroke={colors.separator}
            strokeWidth={value === 0 ? 1.2 : 0.65}
          />
        );
      })}
      {ticks.map((value) => (
        <SvgText
          key={value}
          x={left - 8}
          y={bottom - (value / ceiling) * (bottom - top) + 4}
          textAnchor="end"
          fill={colors.secondary}
          fontSize={11}
          fontFamily={fonts.medium}
        >
          {value}
        </SvgText>
      ))}
      {days.map((day, index) => {
        const x = left + slot * (index + 0.5),
          h = (day.done / ceiling) * (bottom - top);
        return (
          <Svg key={day.day}>
            <Rect
              x={x - 10}
              y={bottom - h}
              width={20}
              height={h}
              rx={3}
              fill={index === days.length - 1 ? colors.accent : colors.blue}
              opacity={index === days.length - 1 ? 1 : 0.72}
            />
            <SvgText
              x={x}
              y={bottom - h - 8}
              textAnchor="middle"
              fill={colors.text}
              fontSize={12}
              fontFamily={fonts.medium}
            >
              {day.done}
            </SvgText>
            <SvgText
              x={x}
              y={181}
              textAnchor="middle"
              fill={colors.secondary}
              fontSize={11}
              fontFamily={fonts.medium}
            >
              {new Date(day.day + "T12:00:00Z").toLocaleDateString("en", {
                weekday: "short",
                timeZone: "UTC",
              })}
            </SvgText>
          </Svg>
        );
      })}
    </Svg>
  );
});
