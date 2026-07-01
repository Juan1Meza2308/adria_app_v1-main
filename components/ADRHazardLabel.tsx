import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

/**
 * Pictograma (rombo) de etiqueta de peligro ADR para móvil.
 *
 * Porta la lógica visual de `ADRHazardLabel` de la web a React Native dibujando
 * el rombo (un cuadrado rotado 45º). No depende de assets SVG (Metro no permite
 * `require` dinámico de SVG sin transformer), por lo que es autocontenido y
 * fiable. Para gradientes ADR (4.1, 5.2, 7, 8…) se usa un color sólido
 * representativo.
 */

interface ADRLabelConfig {
  background: string;
  foreground: string;
  symbol: string;
  name: string;
}

export function getADRLabelConfig(rawCode: string): ADRLabelConfig {
  const code = (rawCode || '').trim();
  if (code.startsWith('1'))
    return { background: '#F08A24', foreground: '#1A1A1A', symbol: '💥', name: 'Explosivos' };
  if (code === '2.1')
    return { background: '#E53935', foreground: '#FFFFFF', symbol: '🔥', name: 'Gas inflamable' };
  if (code === '2.3')
    return { background: '#FFFFFF', foreground: '#1A1A1A', symbol: '☠', name: 'Gas tóxico' };
  if (code === '2.2' || code === '2')
    return { background: '#2E9E5B', foreground: '#FFFFFF', symbol: '⛽', name: 'Gas no inflamable' };
  if (code.startsWith('3'))
    return { background: '#E53935', foreground: '#FFFFFF', symbol: '🔥', name: 'Líquido inflamable' };
  if (code === '4.1')
    return { background: '#FFFFFF', foreground: '#1A1A1A', symbol: '🔥', name: 'Sólido inflamable' };
  if (code === '4.2')
    return { background: '#FFFFFF', foreground: '#1A1A1A', symbol: '🔥', name: 'Inflamación espontánea' };
  if (code === '4.3' || code.startsWith('4'))
    return { background: '#1565C0', foreground: '#FFFFFF', symbol: '🔥', name: 'Peligroso con agua' };
  if (code === '5.1')
    return { background: '#FBC02D', foreground: '#1A1A1A', symbol: '🔥', name: 'Comburente' };
  if (code === '5.2' || code.startsWith('5'))
    return { background: '#FBC02D', foreground: '#1A1A1A', symbol: '🔥', name: 'Peróxido orgánico' };
  if (code === '6.1')
    return { background: '#FFFFFF', foreground: '#1A1A1A', symbol: '☠', name: 'Materia tóxica' };
  if (code === '6.2' || code.startsWith('6'))
    return { background: '#FFFFFF', foreground: '#1A1A1A', symbol: '☣', name: 'Materia infecciosa' };
  if (code.startsWith('7'))
    return { background: '#FBC02D', foreground: '#1A1A1A', symbol: '☢', name: 'Radiactivo' };
  if (code.startsWith('8'))
    return { background: '#1A1A1A', foreground: '#FFFFFF', symbol: '🧪', name: 'Corrosivo' };
  if (code.startsWith('9'))
    return { background: '#FFFFFF', foreground: '#1A1A1A', symbol: '▦', name: 'Mercancías diversas' };
  return { background: '#9CA3AF', foreground: '#1A1A1A', symbol: '⚠', name: 'Etiqueta de peligro' };
}

const SIZES = {
  sm: { box: 52, symbol: 16, code: 12 },
  md: { box: 76, symbol: 24, code: 16 },
  lg: { box: 104, symbol: 34, code: 22 },
} as const;

interface ADRHazardLabelProps {
  /** Código de etiqueta / clase ADR (p.ej. "3", "2.1", "8") */
  code: string;
  size?: keyof typeof SIZES;
  /** Mostrar el nombre descriptivo debajo del rombo */
  showName?: boolean;
}

export default function ADRHazardLabel({ code, size = 'md', showName }: ADRHazardLabelProps) {
  const cfg = getADRLabelConfig(code);
  const s = SIZES[size];
  // Lado del cuadrado para que su diagonal (bounding box) ≈ box.
  const square = s.box * 0.7;

  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <View style={{ width: s.box, height: s.box, alignItems: 'center', justifyContent: 'center' }}>
        <View
          style={[
            styles.diamond,
            {
              width: square,
              height: square,
              backgroundColor: cfg.background,
            },
          ]}
        />
        <View style={styles.content} pointerEvents="none">
          <Text style={{ fontSize: s.symbol, color: cfg.foreground }}>{cfg.symbol}</Text>
          <Text style={{ fontSize: s.code, fontWeight: '700', color: cfg.foreground }}>{code}</Text>
        </View>
      </View>
      {showName ? (
        <Text style={[styles.name, { maxWidth: s.box * 1.6 }]} numberOfLines={2}>
          {cfg.name}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  diamond: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#1A1A1A',
    transform: [{ rotate: '45deg' }],
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontSize: 11,
    color: '#4B5563',
    textAlign: 'center',
  },
});
