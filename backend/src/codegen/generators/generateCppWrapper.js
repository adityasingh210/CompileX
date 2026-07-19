const fs = require('fs');
const path = require('path');

const CPP_RUNTIME = fs.readFileSync(
  path.join(__dirname, '../runtime/cpp/leetcode_runtime_body.txt'),
  'utf8'
);

const CPP_BASE_MAP = {
  int: 'int', long: 'long long', float: 'float', double: 'double',
  boolean: 'bool', char: 'char', string: 'string',
  ListNode: 'ListNode*', TreeNode: 'TreeNode*',
};

function parseTypeMeta(typeStr) {
  const dims = (typeStr.match(/\[\]/g) || []).length;
  const base = typeStr.replace(/\[\]/g, '');
  return { base, dims };
}

function typeToCpp(typeStr) {
  const { base, dims } = parseTypeMeta(typeStr);
  if (!(base in CPP_BASE_MAP)) throw new Error(`Unsupported base type for C++: ${base}`);
  let t = CPP_BASE_MAP[base];
  for (let i = 0; i < dims; i++) t = `vector<${t}>`;
  return t;
}

// Editor mein user ko yahi dikhta hai. Wahi cheez, user ke edits ke saath,
// wrapperCode ke ##USER_CODE_HERE## placeholder pe waapas jaati hai.
function generateCppBoilerplate(schema) {
  const params = schema.params.map((p) => `${typeToCpp(p.type)} ${p.name}`).join(', ');
  const ret = typeToCpp(schema.returnType);
  return `class Solution {
public:
    ${ret} ${schema.functionName}(${params}) {
        // Write your code here

    }
};`;
}

// Judge0 ke liye: ONE combined string. Placeholder POORI Solution class ki jagah hai —
// isliye editor ka boilerplate hi placeholder ki starting value hoti hai, aur
// user/admin ka poora edited class (referenceSolution) yahan waapas jaata hai.
function generateCppWrapper(schema) {
  const ret = typeToCpp(schema.returnType);

  const reads = schema.params
    .map(
      (p, idx) =>
        `    string line${idx};
    getline(cin, line${idx});
    ${typeToCpp(p.type)} ${p.name} = fromJson<${typeToCpp(p.type)}>(parseJson(line${idx}));`
    )
    .join('\n');

  const args = schema.params.map((p) => p.name).join(', ');

  return `${CPP_RUNTIME}

##USER_CODE_HERE##

int main() {
    ios_base::sync_with_stdio(false);
    cin.tie(NULL);

${reads}

    Solution sol;
    ${ret} result = sol.${schema.functionName}(${args});
    cout << toStr(result) << endl;
    return 0;
}
`;
}

module.exports = { generateCppWrapper, generateCppBoilerplate, typeToCpp, parseTypeMeta };
