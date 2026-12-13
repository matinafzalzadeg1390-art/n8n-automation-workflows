#!/usr/bin/env node
// Structural validator for n8n workflow exports (no dependencies).
// Usage: node scripts/validate.js workflows/*.json
const fs = require('fs');
const path = require('path');

const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : fs.readdirSync(path.join(__dirname, '..', 'workflows'))
      .filter((f) => f.endsWith('.json'))
      .map((f) => path.join(__dirname, '..', 'workflows', f));

let failed = 0;
for (const file of files) {
  const errors = [];
  let wf;
  try { wf = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { errors.push(`invalid JSON: ${e.message}`); }
  if (wf) {
    if (!wf.name) errors.push('missing workflow name');
    if (!Array.isArray(wf.nodes) || !wf.nodes.length) errors.push('no nodes');
    if (typeof wf.connections !== 'object') errors.push('missing connections');
    const names = new Set(); const ids = new Set();
    for (const n of wf.nodes || []) {
      for (const k of ['id', 'name', 'type', 'typeVersion', 'position', 'parameters']) if (n[k] === undefined) errors.push(`node "${n.name}" missing ${k}`);
      if (names.has(n.name)) errors.push(`duplicate node name "${n.name}"`); names.add(n.name);
      if (ids.has(n.id)) errors.push(`duplicate node id "${n.id}"`); ids.add(n.id);
      if (n.type === 'n8n-nodes-base.code') {
        try { new Function('$input', '$', '$json', n.parameters.jsCode); } catch (e) { errors.push(`node "${n.name}" JS syntax: ${e.message}`); }
      }
      for (const c of Object.values(n.credentials || {})) {
        if (!/^[A-Z_]+_CREDENTIAL_ID$/.test(c.id)) errors.push(`node "${n.name}" credential id is not a placeholder`);
      }
    }
    const targets = new Set();
    for (const [src, outs] of Object.entries(wf.connections || {})) {
      if (!names.has(src)) errors.push(`connection source "${src}" is not a node`);
      for (const branch of outs.main || []) for (const c of branch || []) {
        if (!names.has(c.node)) errors.push(`connection target "${c.node}" is not a node`);
        targets.add(c.node);
      }
    }
    for (const n of wf.nodes || []) {
      const isTrigger = /Trigger$|webhook$/i.test(n.type);
      if (!isTrigger && n.type !== 'n8n-nodes-base.stickyNote' && !targets.has(n.name)) errors.push(`node "${n.name}" has no input`);
    }
    // $('Node Name') references must point at existing nodes
    const refs = JSON.stringify(wf.nodes).matchAll(/\$\(\\?'([^'\\]+)\\?'\)/g);
    for (const [, ref] of refs) if (!names.has(ref)) errors.push(`expression references unknown node "${ref}"`);
  }
  const label = path.basename(file);
  if (errors.length) { failed++; console.log(`✗ ${label}\n  - ${errors.join('\n  - ')}`); }
  else console.log(`✓ ${label} (${wf.nodes.length} nodes, ${Object.keys(wf.connections).length} connection sources)`);
}
process.exit(failed ? 1 : 0);
