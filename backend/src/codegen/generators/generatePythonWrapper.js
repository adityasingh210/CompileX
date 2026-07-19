const fs = require('fs');
const path = require('path');

const PY_RUNTIME = fs.readFileSync(
  path.join(__dirname, '../runtime/python/leetcode_runtime_body.py'),
  'utf8'
);

const PY_TYPE_HINT = {
  int: 'int', long: 'int', float: 'float', double: 'float',
  boolean: 'bool', char: 'str', string: 'str',
  ListNode: 'Optional[ListNode]', TreeNode: 'Optional[TreeNode]',
};

function parseTypeMeta(typeStr) {
  const dims = (typeStr.match(/\[\]/g) || []).length;
  const base = typeStr.replace(/\[\]/g, '');
  return { base, dims };
}

function typeToPyHint(typeStr) {
  const { base, dims } = parseTypeMeta(typeStr);
  if (!(base in PY_TYPE_HINT)) throw new Error(`Unsupported base type for Python: ${base}`);
  let t = PY_TYPE_HINT[base];
  for (let i = 0; i < dims; i++) t = `List[${t}]`;
  return t;
}

// LeetCode-style: class Solution ke andar type-hinted method — editor mein yahi dikhta hai.
function generatePythonBoilerplate(schema) {
  const params = schema.params
    .map((p) => `${p.name}: ${typeToPyHint(p.type)}`)
    .join(', ');
  const ret = typeToPyHint(schema.returnType);
  return `class Solution:
    def ${schema.functionName}(self, ${params}) -> ${ret}:
        # Write your code here
        pass`;
}

// Judge0 ke liye: runtime + ##USER_CODE_HERE## (poori class Solution) + driver, ek hi file.
function generatePythonWrapper(schema) {
  const reads = schema.params
    .map((p, idx) => {
      const { base, dims } = parseTypeMeta(p.type);
      return `    ${p.name} = parse_val(json.loads(_lines[${idx}]), "${base}", ${dims})`;
    })
    .join('\n')
    .trimStart();

  const args = schema.params.map((p) => p.name).join(', ');
  const retMeta = parseTypeMeta(schema.returnType);

  return `${PY_RUNTIME}

##USER_CODE_HERE##

if __name__ == "__main__":
    _lines = sys.stdin.read().split("\\n")
    ${reads}

    sol = Solution()
    result = sol.${schema.functionName}(${args})
    print(serialize(result, "${retMeta.base}", ${retMeta.dims}))
`;
}

module.exports = { generatePythonWrapper, generatePythonBoilerplate, typeToPyHint, parseTypeMeta };
