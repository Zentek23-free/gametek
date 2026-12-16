// Compat three.js r128 : ajoute les API récentes utilisées par les libs de véhicules/objets.
(function () {
  const THREE = window.THREE;
  if (!THREE) return;

  // Color.getRGB(target) — absent en r128 (valeurs brutes, sans gestion de couleur)
  if (!THREE.Color.prototype.getRGB) {
    THREE.Color.prototype.getRGB = function (target) {
      target = target || { r: 0, g: 0, b: 0 };
      target.r = this.r; target.g = this.g; target.b = this.b;
      return target;
    };
  }
  if (!THREE.Color.prototype.setRGB.__compat) {
    const f = THREE.Color.prototype.setRGB;
    THREE.Color.prototype.setRGB = function (r, g, b) { return f.call(this, r, g, b); };
    THREE.Color.prototype.setRGB.__compat = true;
  }

  // BufferGeometry.applyQuaternion(q) — absent en r128
  if (!THREE.BufferGeometry.prototype.applyQuaternion) {
    const _m = new THREE.Matrix4();
    THREE.BufferGeometry.prototype.applyQuaternion = function (q) {
      _m.makeRotationFromQuaternion(q);
      this.applyMatrix4(_m);
      return this;
    };
  }

  // toNonIndexed() sur géométrie déjà non indexée : retourne this sans spammer la console
  const tni = THREE.BufferGeometry.prototype.toNonIndexed;
  if (!tni.__compat) {
    THREE.BufferGeometry.prototype.toNonIndexed = function () {
      if (this.index === null) return this;
      return tni.call(this);
    };
    THREE.BufferGeometry.prototype.toNonIndexed.__compat = true;
  }
})();
