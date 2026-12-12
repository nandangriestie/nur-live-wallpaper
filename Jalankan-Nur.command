#!/bin/bash
cd "$(dirname "$0")"
npx electron . >/dev/null 2>&1 &
