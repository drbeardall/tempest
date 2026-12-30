import { Image, StyleSheet, View } from "react-native";
import type { ImageSourcePropType, StyleProp, ViewStyle } from "react-native";
import Svg, { Image as SvgImage } from "react-native-svg";
import { REFERENCE_BOARD_SIZE, REFERENCE_SCENES } from "./core";
import type { SceneKey } from "./core";
import { SCENES } from "./scenes";

/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundles original images through require(). */
const BOARDS: Record<"a" | "b", ImageSourcePropType> = {
  a: require("../assets/scenes/reference-board-a.png"),
  b: require("../assets/scenes/reference-board-b.png"),
};
/* eslint-enable @typescript-eslint/no-require-imports */

/** A decorative viewport into the owner's original board pixels. It excludes mock readings and controls. */
export function SceneArtwork({ scene, style }: { scene: SceneKey; style?: StyleProp<ViewStyle> }) {
  const crop = REFERENCE_SCENES[scene];
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { overflow: "hidden" }, style]}>
    {crop ? <Svg width="100%" height="100%" viewBox={`${crop.x} ${crop.y} ${crop.width} ${crop.height}`} preserveAspectRatio="xMidYMid slice" accessible={false} style={{ overflow: "hidden" }}>
      <SvgImage href={BOARDS[crop.board]} x={0} y={0} width={REFERENCE_BOARD_SIZE.width} height={REFERENCE_BOARD_SIZE.height} />
    </Svg> : <Image source={SCENES[scene]} alt="" resizeMode="cover" accessible={false} style={{ width: "100%", height: "100%" }} />}
  </View>;
}
