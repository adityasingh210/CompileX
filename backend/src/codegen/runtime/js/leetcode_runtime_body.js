class ListNode {
    constructor(val, next) {
        this.val = (val === undefined ? 0 : val);
        this.next = (next === undefined ? null : next);
    }
}

class TreeNode {
    constructor(val, left, right) {
        this.val = (val === undefined ? 0 : val);
        this.left = (left === undefined ? null : left);
        this.right = (right === undefined ? null : right);
    }
}

function buildList(arr) {
    const dummy = new ListNode(0);
    let cur = dummy;
    for (const v of arr) {
        cur.next = new ListNode(v);
        cur = cur.next;
    }
    return dummy.next;
}

function buildTree(arr) {
    if (!arr.length) return null;
    const nodes = arr.map((v) => (v === null ? null : new TreeNode(v)));
    let idx = 1;
    const q = [];
    if (nodes[0]) q.push(0);
    while (q.length && idx < nodes.length) {
        const cur = q.shift();
        if (idx < nodes.length) {
            nodes[cur].left = nodes[idx];
            if (nodes[idx]) q.push(idx);
            idx++;
        }
        if (idx < nodes.length) {
            nodes[cur].right = nodes[idx];
            if (nodes[idx]) q.push(idx);
            idx++;
        }
    }
    return nodes[0];
}

// base: "int" | "long" | "float" | "double" | "boolean" | "char" | "string" | "ListNode" | "TreeNode"
// dims: array nesting depth (0 = scalar)
function parseVal(j, base, dims) {
    if (dims > 0) return j.map((e) => parseVal(e, base, dims - 1));
    if (base === 'ListNode') return buildList(j);
    if (base === 'TreeNode') return buildTree(j);
    return j; // number/boolean/string JSON.parse se already sahi type mein hain
}

function serialize(v, base, dims) {
    if (dims > 0) return '[' + v.map((e) => serialize(e, base, dims - 1)).join(',') + ']';
    if (base === 'string' || base === 'char') return JSON.stringify(v);
    if (base === 'ListNode') {
        const out = [];
        while (v) { out.push(v.val); v = v.next; }
        return '[' + out.join(',') + ']';
    }
    if (base === 'TreeNode') {
        if (!v) return '[]';
        const vals = [];
        const q = [v];
        while (q.length) {
            const cur = q.shift();
            if (!cur) { vals.push('null'); continue; }
            vals.push(String(cur.val));
            q.push(cur.left);
            q.push(cur.right);
        }
        while (vals.length && vals[vals.length - 1] === 'null') vals.pop();
        return '[' + vals.join(',') + ']';
    }
    return JSON.stringify(v);
}
