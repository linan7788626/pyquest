// ============================================================
// Phaser 4 Group iteration compatibility helpers
// - Phaser 4 replaced Phaser.Structs.Set with native JS Set on Group#children
//   (no .iterate(), and .entries is Set.prototype.entries, not an Array).
// - groupMembers() returns a fresh snapshot Array safe against mid-loop destroy()
//   and stays compatible with legacy/test stubs exposing .children.iterate().
// ============================================================

export function groupMembers(group) {
  if (!group) return [];
  if (typeof group.getChildren === 'function') {
    return Array.from(group.getChildren());
  }
  const ch = group.children;
  if (!ch) return [];
  if (typeof ch[Symbol.iterator] === 'function') {
    return Array.from(ch);
  }
  if (Array.isArray(ch.entries)) {
    return ch.entries.slice();
  }
  if (typeof ch.iterate === 'function') {
    const out = [];
    ch.iterate((item) => out.push(item));
    return out;
  }
  return [];
}

export function eachGroupMember(group, fn) {
  for (const item of groupMembers(group)) {
    fn(item);
  }
}
