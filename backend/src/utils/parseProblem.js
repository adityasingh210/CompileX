const VALID_BASE_TYPES = new Set([
  'int', 'long', 'float', 'double', 'boolean', 'char', 'string', 'ListNode', 'TreeNode',
]);

function isValidType(typeStr) {
  if (typeof typeStr !== 'string') return false;
  const base = typeStr.replace(/\[\]/g, '').trim();
  return VALID_BASE_TYPES.has(base);
}

function parseProblem(structure) {
  let obj;
  
  // Frontend se object aaye ya string, donon handle ho gaye
  if (typeof structure === 'object' && structure !== null) {
    obj = structure;
  } else if (typeof structure === 'string') {
    try {
      obj = JSON.parse(structure);
    } catch (e) {
      throw new Error("structure valid JSON nahi hai: " + e.message);
    }
  } else {
    throw new Error("structure ka type invalid hai");
  }
   if (typeof obj === "string") {
    obj = JSON.parse(obj);
}
  // ... (Aapki baaki saari validations bilkul sahi hain) ...
  if (!obj.functionName || typeof obj.functionName !== 'string') {
    throw new Error("structure mein 'functionName' missing hai");
  }
  if (!Array.isArray(obj.params)) {
    throw new Error("structure mein 'params' array hona chahiye");
  }
  for (const p of obj.params) {
    if (!p.name || typeof p.name !== 'string') throw new Error("har param mein 'name' hona chahiye");
    if (!p.type || typeof p.type !== 'string' || !isValidType(p.type)) {
      throw new Error(`param '${p.name}' ka type '${p.type}' supported nahi hai`);
    }
  }
  if (!obj.returnType || typeof obj.returnType !== 'string' || !isValidType(obj.returnType)) {
    throw new Error(`returnType '${obj.returnType}' supported nahi hai`);
  }

  // FIXED OUTPUT: Is pure safe object ko wapas stringify karke return karo 
  // taaki aage ka backend code isko bina crash huye parse kar sake!
  return JSON.stringify({
    functionName: obj.functionName,
    params: obj.params.map((p) => ({ name: p.name.trim(), type: p.type.trim() })),
    returnType: obj.returnType.trim(),
  });
}

module.exports = { parseProblem };