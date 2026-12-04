import Svg, { Path, Rect } from 'react-native-svg';

export type TabName = 'vandaag' | 'training' | 'voeding' | 'slaap' | 'gewicht' | 'progressie' | 'gezondheid';

export type TabIconProps = {
  name: TabName;
  color: string;
  size?: number;
};

/** Lijniconen van de tabbalk, overgenomen uit B-Vandaag. */
export function TabIcon({ name, color, size = 24 }: TabIconProps) {
  const stroke = {
    stroke: color,
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'vandaag' ? (
        <>
          <Rect x={4} y={5} width={16} height={15} rx={3} {...stroke} />
          <Path d="M4 10h16M9 3v4M15 3v4" {...stroke} />
        </>
      ) : null}
      {name === 'training' ? <Path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12" {...stroke} /> : null}
      {name === 'voeding' ? <Path d="M4 12h16a8 8 0 0 1-16 0zM9 8c0-1.5 1-1.5 1-3M14 8c0-1.5 1-1.5 1-3" {...stroke} /> : null}
      {name === 'slaap' ? <Path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" {...stroke} /> : null}
      {name === 'gewicht' ? (
        <>
          <Rect x={4} y={4} width={16} height={16} rx={4} {...stroke} />
          <Path d="M8.5 10a5 5 0 0 1 7 0M12 10.5l1.5-2.5" {...stroke} />
        </>
      ) : null}
      {name === 'progressie' ? <Path d="M4 19V5M4 19h16M8 15l3.5-4 3 2.5L19 8" {...stroke} /> : null}
      {name === 'gezondheid' ? (
        <Path d="M12 20s-7-4.4-7-9.6A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.4c0 5.2-7 9.6-7 9.6zM8.5 12.5h2l1-2 1.5 3.5 1-1.5h1.5" {...stroke} />
      ) : null}
    </Svg>
  );
}
