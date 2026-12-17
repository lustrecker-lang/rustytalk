#!/bin/sh
# Makes the two small font files the website loads from the whole one (which stays here, unpublished):
# only the weights used (400 to 700) and the Latin letters; Cyrillic goes in its own file, fetched only where it's needed.
# Needs: pip install fonttools brotli. Run in the website's folder: sh _tools/font.sh
set -e
IN=_tools/AlloVariable.woff2
fonttools varLib.instancer "$IN" wght=400:700 ROND=50 -o /tmp/allo.ttf -q
FEAT='kern,mark,mkmk,ccmp,calt,liga,locl,tnum,case'
pyftsubset /tmp/allo.ttf --unicodes='U+0000-024F,U+0259,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+1E9E,U+2000-206F,U+20A0-20BF,U+2116,U+2122,U+2190-2199,U+2212,U+2215,U+00D7' --layout-features="$FEAT" --flavor=woff2 --output-file=fonts/allo-latin.woff2
pyftsubset /tmp/allo.ttf --unicodes='U+0400-052F' --layout-features="$FEAT" --flavor=woff2 --output-file=fonts/allo-cyrillic.woff2
rm /tmp/allo.ttf
