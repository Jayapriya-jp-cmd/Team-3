#!/bin/bash

echo "=== Nuclei Diagnostic Check ==="
echo ""

# Check if nuclei command exists
echo "1. Checking if 'nuclei' command is available..."
if command -v nuclei &> /dev/null; then
    echo "✓ Nuclei found in PATH"
    NUCLEI_PATH=$(which nuclei)
    echo "  Path: $NUCLEI_PATH"
else
    echo "✗ Nuclei NOT found in PATH"
    echo "  Installing nuclei..."
    apt update && apt install -y nuclei
fi

echo ""
echo "2. Checking Nuclei version..."
nuclei -version

echo ""
echo "3. Checking if templates are installed..."
if [ -d "$HOME/.nuclei" ]; then
    echo "✓ Nuclei templates directory exists"
    ls -la $HOME/.nuclei/
else
    echo "⚠ Nuclei templates directory not found"
    echo "  Updating templates..."
    nuclei -update
fi

echo ""
echo "4. Testing simple Nuclei scan..."
# Create temp test file
echo "example.com" > /tmp/test-targets.txt
echo "  Running: nuclei -l /tmp/test-targets.txt -json -o /tmp/test-output.json"
nuclei -l /tmp/test-targets.txt -json -o /tmp/test-output.json -timeout 5
RESULT=$?
echo "  Exit code: $RESULT"

if [ -f /tmp/test-output.json ]; then
    echo "✓ Output file created"
    head -n 5 /tmp/test-output.json
else
    echo "✗ No output file generated"
fi

echo ""
echo "5. Environment variables:"
echo "  NUCLEI_PATH=$NUCLEI_PATH"
echo "  HOME=$HOME"
echo "  PATH=$PATH"

echo ""
echo "=== End Diagnostic Check ==="
