#!/usr/bin/env bash
# Rebuilds every artifact: web client, service host, launcher, payload and setup.exe.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

CSC="/c/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe"
NODE_EXE="${NODE_EXE:-/c/Program Files/nodejs/node.exe}"
if [ ! -f "$NODE_EXE" ]; then
  NODE_EXE="$(command -v node)"
fi
if [ -z "$NODE_EXE" ] || [ ! -f "$NODE_EXE" ]; then
  echo "node.exe not found. Set NODE_EXE to the full path of node.exe." >&2
  exit 1
fi

echo "==> 1/6  building web client"
./node_modules/.bin/vite build > build_vite.log 2>&1

echo "==> 2/6  compiling service host"
( cd service && MSYS_NO_PATHCONV=1 "$CSC" -nologo -optimize -target:exe \
    -out:PfmService.exe -reference:System.ServiceProcess.dll PfmService.cs \
    > ../build_csc_service.log 2>&1 )

echo "==> 3/6  compiling desktop launcher"
( cd service && MSYS_NO_PATHCONV=1 "$CSC" -nologo -optimize -target:winexe \
    -out:PfmLauncher.exe -reference:System.Windows.Forms.dll -reference:System.Drawing.dll \
    PfmLauncher.cs > ../build_csc_launcher.log 2>&1 )

echo "==> 4/6  staging payload"
rm -rf build/payload
mkdir -p build/payload/runtime build/payload/app
cp "$NODE_EXE" build/payload/runtime/node.exe
cp server/server.cjs build/payload/app/
cp -r server/public build/payload/app/public
cp service/PfmService.exe service/PfmLauncher.exe build/payload/

echo "==> 5/6  packing payload"
python -I scripts/make_payload.py build/payload build/pfm-payload.zip

echo "==> 6/6  compiling setup.exe"
( cd service && MSYS_NO_PATHCONV=1 "$CSC" -nologo -optimize -target:winexe \
    -win32manifest:setup.manifest \
    -out:../build/setup.exe \
    -reference:System.Windows.Forms.dll -reference:System.Drawing.dll \
    -reference:System.IO.Compression.dll -reference:System.IO.Compression.FileSystem.dll \
    -reference:System.ServiceProcess.dll -reference:System.Management.dll \
    -resource:../build/pfm-payload.zip,pfm-payload.zip \
    Setup.cs > ../build_csc_setup.log 2>&1 )

echo
echo "BUILD OK"
mv build/setup.exe setup.exe
rm -rf build
ls -la setup.exe
