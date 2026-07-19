const fs = require('fs');
const path = require('path');

const JS_RUNTIME = fs.readFileSync(
  path.join(__dirname, '../runtime/js/leetcode_runtime_body.js'),
  'utf8'
);

const JS_TYPE_HINT = {
  int: 'number', long: 'number', float: 'number', double: 'number',
  boolean: 'boolean', char: 'string', string: 'string',
  ListNode: 'ListNode', TreeNode: 'TreeNode',
};

function parseTypeMeta(typeStr) {
  const dims = (typeStr.match(/\[\]/g) || []).length;
  const base = typeStr.replace(/\[\]/g, '');
  return { base, dims };
}

function typeToJsDoc(typeStr) {
  const { base, dims } = parseTypeMeta(typeStr);
  if (!(base in JS_TYPE_HINT)) throw new Error(`Unsupported base type for JS: ${base}`);
  return JS_TYPE_HINT[base] + '[]'.repeat(dims);
}

// LeetCode-style: JSDoc @param/@return + var fn = function(){} — koi class nahi, yehi LeetCode ka JS format hai.
function generateJsBoilerplate(schema) {
  const paramDocs = schema.params
    .map((p) => ` * @param {${typeToJsDoc(p.type)}} ${p.name}`)
    .join('\n');
  const retDoc = typeToJsDoc(schema.returnType);
  const argNames = schema.params.map((p) => p.name).join(', ');
  return `/**
${paramDocs}
 * @return {${retDoc}}
 */
var ${schema.functionName} = function(${argNames}) {
    // Write your code here

};`;
}

// Judge0 ke liye: runtime + ##USER_CODE_HERE## (poora function assignment) + driver, ek hi file.
function generateJsWrapper(schema) {
  const reads = schema.params
    .map((p, idx) => {
      const { base, dims } = parseTypeMeta(p.type);
      return `const ${p.name} = parseVal(JSON.parse(_lines[${idx}]), "${base}", ${dims});`;
    })
    .join('\n');

  const args = schema.params.map((p) => p.name).join(', ');
  const retMeta = parseTypeMeta(schema.returnType);

  return `${JS_RUNTIME}

##USER_CODE_HERE##

const _lines = require('fs').readFileSync(0, 'utf8').split('\\n');
${reads}

const result = ${schema.functionName}(${args});
console.log(serialize(result, "${retMeta.base}", ${retMeta.dims}));
`;
}

module.exports = { generateJsWrapper, generateJsBoilerplate, typeToJsDoc, parseTypeMeta };
