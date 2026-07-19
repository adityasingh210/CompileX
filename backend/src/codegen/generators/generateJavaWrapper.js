const fs = require('fs');
const path = require('path');

const JAVA_RUNTIME_RAW = fs.readFileSync(
  path.join(__dirname, '../runtime/java/LeetCodeRuntime.java'),
  'utf8'
);

// public modifier hata rahe hain kyunki single-file wrapper mein sirf EK public class (Main) allowed hai
const JAVA_RUNTIME = JAVA_RUNTIME_RAW
  .replace('public class LeetCodeRuntime', 'class LeetCodeRuntime')
  .split('\n')
  .filter((line) => !line.trim().startsWith('import '))
  .join('\n');

const JAVA_BASE_MAP = {
  int: 'int', long: 'long', float: 'float', double: 'double',
  boolean: 'boolean', char: 'char', string: 'String',
  ListNode: 'ListNode', 
  TreeNode: 'TreeNode',
};

function parseTypeMeta(typeStr) {
  const dims = (typeStr.match(/\[\]/g) || []).length;
  const base = typeStr.replace(/\[\]/g, '');
  return { base, dims };
}

function typeToJava(typeStr) {
  const { base, dims } = parseTypeMeta(typeStr);
  if (!(base in JAVA_BASE_MAP)) throw new Error(`Unsupported base type for Java: ${base}`);
  return JAVA_BASE_MAP[base] + '[]'.repeat(dims);
}

function generateJavaBoilerplate(schema) {
  const params = schema.params.map((p) => `${typeToJava(p.type)} ${p.name}`).join(', ');
  const ret = typeToJava(schema.returnType);
  return `class Solution {
    public ${ret} ${schema.functionName}(${params}) {
        // Write your code here

    }
}`;
}

function generateJavaWrapper(schema) {
  const reads = schema.params
    .map((p, idx) => {
      const { base, dims } = parseTypeMeta(p.type);
      const javaType = typeToJava(p.type);
      return `        String line${idx} = br.readLine();
        ${javaType} ${p.name} = (${javaType}) LeetCodeRuntime.convert(LeetCodeRuntime.parseJson(line${idx}), "${base}", ${dims});`;
    })
    .join('\n');

  const args = schema.params.map((p) => p.name).join(', ');
  const ret = typeToJava(schema.returnType);
  const { base: retBase, dims: retDims } = parseTypeMeta(schema.returnType);

  // ListNode/TreeNode ka null result "[]" print hona chahiye, "null" nahi
  const isNodeType = (retBase === 'ListNode' || retBase === 'TreeNode') && retDims === 0;
  const printLogic = isNodeType
    ? `        if (result == null) {
            System.out.println("[]");
        } else {
            System.out.println(LeetCodeRuntime.toStr(result));
        }`
    : `        System.out.println(LeetCodeRuntime.toStr(result));`;

  return `import java.io.*;
import java.util.*;
import java.lang.reflect.Array;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
${reads}

        Solution sol = new Solution();
        ${ret} result = sol.${schema.functionName}(${args});
${printLogic}
    }
}

##USER_CODE_HERE##

${JAVA_RUNTIME}
`;
}

module.exports = { generateJavaWrapper, generateJavaBoilerplate, typeToJava, parseTypeMeta };