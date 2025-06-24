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
  return (
    <Image
      source={require("../assets/images/logo.png")}
      style={[
        styles.logo,
        {
          width: size,
          height: size,
        },
        style,
      ]}
      resizeMode="contain"
    />
  );
};

const styles = StyleSheet.create({
  logo: {
    borderRadius: 20,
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
