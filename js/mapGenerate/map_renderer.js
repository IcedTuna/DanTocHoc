// map_renderer.js
export class TilemapStage {
  constructor(canvas, clustersMap, tilesBasePath = './tiles_16x16') {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.clustersMap = clustersMap; // object .clusters từ terrain_clusters.json
    this.tilesBasePath = tilesBasePath.replace(/\/$/, '');
    this.imageCache = new Map();
    this.showGrid = false; // Lưới mặc định ẩn
    this.tileSize = 16;
  }

  // [col, row] -> ./tiles_16x16/tile_r03_c05.png
  getTileSrc(coord) {
    const [col, row] = coord;
    const r = String(row).padStart(2, '0');
    const c = String(col).padStart(2, '0');
    return `${this.tilesBasePath}/tile_r${r}_c${c}.png`;
  }

  loadImage(src) {
    if (this.imageCache.has(src)) {
      return Promise.resolve(this.imageCache.get(src));
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        this.imageCache.set(src, img);
        resolve(img);
      };
      img.onerror = () => {
        console.warn('Không tải được tile:', src);
        resolve(null);
      };
      img.src = src;
    });
  }

  // Chuẩn bị kích thước canvas khớp với map đầu tiên (hoặc map lớn nhất)
  fitCanvasToMap(mapData) {
    this.tileSize = mapData.tileSize || 16;
    this.canvas.width = mapData.pixelWidth || mapData.cols * this.tileSize;
    this.canvas.height = mapData.pixelHeight || mapData.rows * this.tileSize;
    this.ctx.imageSmoothingEnabled = false;
  }

  clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  // Append 1 map json lên màn hình hiện tại (giữ nguyên các nét vẽ trước đó)
  async appendMap(mapData) {
    if (!mapData || !Array.isArray(mapData.layers)) return;

    if (this.canvas.width === 0 || this.canvas.height === 0) {
      this.fitCanvasToMap(mapData);
    }

    const ts = mapData.tileSize || this.tileSize;
    const drawTasks = [];

    // Duyệt theo thứ tự layers (Ground -> Objects)
    for (const layer of mapData.layers) {
      if (layer.visible === false || !Array.isArray(layer.grid)) continue;

      for (let row = 0; row < layer.grid.length; row++) {
        const rowArr = layer.grid[row];
        if (!Array.isArray(rowArr)) continue;

        for (let col = 0; col < rowArr.length; col++) {
          const cell = rowArr[col];
          if (!cell) continue; // Bỏ qua null

          // Hỗ trợ cả object {cluster, key, coord} lẫn coord trực tiếp nếu có
          let coord = null;
          if (Array.isArray(cell.coord)) {
            coord = cell.coord;
          } else if (cell.cluster && cell.key != null) {
            coord = this.clustersMap?.[cell.cluster]?.[String(cell.key)] ?? null;
          }

          if (!coord) continue;

          const src = this.getTileSrc(coord);
          const dx = col * ts;
          const dy = row * ts;

          drawTasks.push(
            this.loadImage(src).then((img) => {
              if (img) {
                this.ctx.drawImage(img, dx, dy, ts, ts);
              }
            })
          );
        }
      }
    }

    await Promise.all(drawTasks);

    if (this.showGrid) {
      this.drawGrid();
    }
  }

  // Vẽ lại toàn bộ danh sách map (dùng khi bật/tắt lưới để không vẽ đè đường lưới)
  async renderAll(mapList) {
    this.clear();
    if (mapList.length > 0) {
      this.fitCanvasToMap(mapList[0]);
    }
    for (const m of mapList) {
      await this.appendMap(m);
    }
  }

  setGridVisible(visible, mapListForRedraw = null) {
    this.showGrid = Boolean(visible);
    if (Array.isArray(mapListForRedraw)) {
      this.renderAll(mapListForRedraw);
    } else if (this.showGrid) {
      this.drawGrid();
    }
  }

  drawGrid() {
    const { width, height } = this.canvas;
    const ts = this.tileSize;
    const ctx = this.ctx;

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;

    ctx.beginPath();
    for (let x = 0; x <= width; x += ts) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
    for (let y = 0; y <= height; y += ts) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();
    ctx.restore();
  }
}