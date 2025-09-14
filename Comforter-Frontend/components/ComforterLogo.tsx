import React from "react";
import { Image, StyleSheet, ImageStyle } from "react-native";

interface ComforterLogoProps {
  size?: number;
  style?: ImageStyle;
}

export const ComforterLogo: React.FC<ComforterLogoProps> = ({
  size = 80,
  style,
}) => {
  // Calculate border radius proportional to size (25% of size)
  const borderRadius = Math.min(size * 0.25, 20);

  return (
    <Image
      source={require("../assets/images/logo.png")}
      style={[
        styles.logo,
        {
          width: size,
          height: size,
          borderRadius: borderRadius,
        },
        style,
      ]}
      resizeMode="contain"
    />
  );
};

const styles = StyleSheet.create({
  logo: {
    overflow: "hidden", // Ensures border radius is applied properly on all platforms
    backgroundColor: "transparent", // Prevents background color bleeding
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
});
