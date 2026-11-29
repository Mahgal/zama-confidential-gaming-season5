const fs = require('fs');
const path = require('path');
const solc = require('solc');

const root = path.join(__dirname, '..');
const contractsDir = path.join(root, 'contracts');
const artifactsDir = path.join(root, 'artifacts');

function findImports(importPath) {
  const candidates = [
    path.join(root, 'node_modules', importPath),
    path.join(contractsDir, importPath),
    path.join(root, importPath),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return { contents: fs.readFileSync(candidate, 'utf8') };
    }
  }
  return { error: `File not found: ${importPath}` };
}

function compileOne(fileName) {
  const sourcePath = path.join(contractsDir, fileName);
  const input = {
    language: 'Solidity',
    sources: {
      [fileName]: { content: fs.readFileSync(sourcePath, 'utf8') },
    },
    settings: {
      optimizer: { enabled: true, runs: 200 },
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
    },
  };

  const output = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }));
  const errors = (output.errors || []).filter((e) => e.severity === 'error');
  if (errors.length) {
    throw new Error(errors.map((e) => e.formattedMessage).join('\n'));
  }
  const contractName = Object.keys(output.contracts[fileName])[0];
  const compiled = output.contracts[fileName][contractName];
  const artifact = {
    contractName,
    abi: compiled.abi,
    bytecode: `0x${compiled.evm.bytecode.object}`,
    compiler: solc.version(),
    source: `contracts/${fileName}`,
  };
  fs.mkdirSync(artifactsDir, { recursive: true });
  fs.writeFileSync(path.join(artifactsDir, `${contractName}.json`), JSON.stringify(artifact, null, 2));
  return artifact;
}

const local = compileOne('ConfidentialHighLowLocal.sol');
const fhevm = compileOne('ConfidentialHighLowFHEVM.sol');
console.log(`compiled ${local.contractName}: abi=${local.abi.length} bytecode=${local.bytecode.length}`);
console.log(`compiled ${fhevm.contractName}: abi=${fhevm.abi.length} bytecode=${fhevm.bytecode.length}`);
