#!/bin/bash

# Image Optimization Script for Comforter App
# This script optimizes images for web performance

echo "🚀 Starting image optimization for web performance..."

# Create optimized images directory
mkdir -p assets/images/optimized

# Check if imagemagick is installed
if ! command -v convert &> /dev/null; then
    echo "❌ ImageMagick not found. Installing..."
    if [[ "$OSTYPE" == "darwin"* ]]; then
        brew install imagemagick
    else
        echo "Please install ImageMagick manually"
        exit 1
    fi
fi

# Check if cwebp is installed
if ! command -v cwebp &> /dev/null; then
    echo "❌ WebP tools not found. Installing..."
    if [[ "$OSTYPE" == "darwin"* ]]; then
        brew install webp
    else
        echo "Please install WebP tools manually"
        exit 1
    fi
fi

# Function to optimize image
optimize_image() {
    local input_file="$1"
    local output_base="$2"
    local quality="${3:-85}"
    
    echo "📸 Optimizing $input_file..."
    
    # Create WebP version
    cwebp -q $quality "$input_file" -o "${output_base}.webp"
    
    # Create optimized PNG (if not already PNG)
    if [[ "$input_file" != *.png ]]; then
        convert "$input_file" -quality $quality "${output_base}.png"
    else
        # Optimize existing PNG
        convert "$input_file" -strip -quality $quality "${output_base}.png"
    fi
    
    # Create AVIF if supported
    if command -v avifenc &> /dev/null; then
        avifenc -q $quality "$input_file" "${output_base}.avif"
    fi
    
    echo "✅ Created optimized versions of $input_file"
}

# Optimize main logo (the 658KB culprit from Lighthouse)
if [ -f "assets/images/logo.png" ]; then
    echo "🎯 Optimizing main logo (high priority from Lighthouse audit)..."
    
    # Create multiple sizes for responsive images
    convert "assets/images/logo.png" -resize 512x512 "assets/images/optimized/logo-512.png"
    convert "assets/images/logo.png" -resize 256x256 "assets/images/optimized/logo-256.png"
    convert "assets/images/logo.png" -resize 128x128 "assets/images/optimized/logo-128.png"
    convert "assets/images/logo.png" -resize 64x64 "assets/images/optimized/logo-64.png"
    
    # Create WebP versions
    cwebp -q 90 "assets/images/optimized/logo-512.png" -o "assets/images/optimized/logo-512.webp"
    cwebp -q 90 "assets/images/optimized/logo-256.png" -o "assets/images/optimized/logo-256.webp"
    cwebp -q 90 "assets/images/optimized/logo-128.png" -o "assets/images/optimized/logo-128.webp"
    cwebp -q 90 "assets/images/optimized/logo-64.png" -o "assets/images/optimized/logo-64.webp"
    
    echo "📊 Logo optimization results:"
    echo "Original size: $(du -h assets/images/logo.png | cut -f1)"
    echo "Optimized 512px WebP: $(du -h assets/images/optimized/logo-512.webp | cut -f1)"
    echo "Optimized 256px WebP: $(du -h assets/images/optimized/logo-256.webp | cut -f1)"
fi

# Optimize other common images
for img in assets/images/*.{png,jpg,jpeg}; do
    if [ -f "$img" ] && [[ "$img" != *"/logo.png" ]]; then
        filename=$(basename "$img" | cut -d. -f1)
        optimize_image "$img" "assets/images/optimized/$filename" 85
    fi
done

# Create PWA icons if they don't exist
if [ -f "assets/images/logo.png" ]; then
    echo "🔧 Creating PWA icon set..."
    
    # PWA required sizes
    sizes=(72 96 128 144 152 192 384 512)
    
    for size in "${sizes[@]}"; do
        convert "assets/images/logo.png" -resize ${size}x${size} "assets/images/optimized/icon-${size}x${size}.png"
        cwebp -q 90 "assets/images/optimized/icon-${size}x${size}.png" -o "assets/images/optimized/icon-${size}x${size}.webp"
    done
    
    # Create maskable icons (required for modern PWA)
    convert "assets/images/logo.png" -resize 512x512 -background white -gravity center -extent 512x512 "assets/images/optimized/maskable-icon-512x512.png"
    convert "assets/images/logo.png" -resize 192x192 -background white -gravity center -extent 192x192 "assets/images/optimized/maskable-icon-192x192.png"
fi

echo "✨ Image optimization completed!"
echo "📈 Expected performance improvement: ~1.97s faster load time"
echo "💾 Expected data savings: ~609KB"
