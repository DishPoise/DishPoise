/* 口味图使用的坐标和间距按 SVG 画布单位计算，网格大小按外圈半径的比例计算 */
var TASTE_RADAR = {
  centerX: 106,
  centerY: 98,
  radius: 64,
  midScale: 0.63,
  innerScale: 0.25,
  horizontalGap: 18,
  verticalGap: 16
};

/* 从正上方开始顺时针排列各项口味，轴线、标签和网格共用同一个角度 */
function radarAngle(index, count) {
  return Math.PI * 2 * index / count - Math.PI / 2;
}

/* 雷达图沿每条轴显示用户选中的各档，未设置的轴留空 */
function buildRadarDataPoints(profile, centerX, centerY, maxRadius) {
  var ranges = activeTasteRanges(profile);
  var points = [];
  for (var index = 0; index < TASTE_LEVEL_GROUPS.length; index = index + 1) {
    var group = TASTE_LEVEL_GROUPS[index];
    var range = ranges[group.key];
    if (!range) {
      continue;
    }
    var angle = radarAngle(index, TASTE_LEVEL_GROUPS.length);
    for (var level = range[0]; level <= range[1]; level = level + 1) {
      var radius = maxRadius * group.options[level].value / TASTE_SCORE_MAX;
      var horizontal = centerX + Math.cos(angle) * radius;
      var vertical = centerY + Math.sin(angle) * radius;
      points.push({
        key: group.key + "_" + level,
        cx: horizontal.toFixed(1),
        cy: vertical.toFixed(1)
      });
    }
  }
  return points;
}

/*
 * 计算五维风味雷达多边形顶点坐标字符串
 * 参数 profile 为口味对象，centerX 和 centerY 为圆心，maxRadius 为半径
 * 返回 SVG points 字符串
 */
function buildRadarPolygonPoints(profile, centerX, centerY, maxRadius) {
  /* 五项各选一档时把五个点连成面，其他情况逐档标点 */
  for (var group of TASTE_LEVEL_GROUPS) {
    if (resolveTasteLevelIndex(group.key, profile) < 0) {
      return "";
    }
  }
  var dataPoints = buildRadarDataPoints(profile, centerX, centerY, maxRadius);
  var coordinates = [];
  var index = 0;
  for (index = 0; index < dataPoints.length; index = index + 1) {
    coordinates.push(dataPoints[index].cx + "," + dataPoints[index].cy);
  }
  return coordinates.join(" ");
}

/*
 * 计算雷达图同心背景五边形顶点坐标字符串
 * 参数 ratio 为缩放比例，centerX 和 centerY 为圆心，maxRadius 为半径
 * 返回 SVG points 字符串
 */
function buildRadarGridPoints(ratio, centerX, centerY, maxRadius) {
  var coordinates = [];
  var total = TASTE_DIMENSIONS.length;
  var index = 0;
  for (index = 0; index < total; index = index + 1) {
    var angle = radarAngle(index, total);
    var horizontal = centerX + Math.cos(angle) * maxRadius * ratio;
    var vertical = centerY + Math.sin(angle) * maxRadius * ratio;
    coordinates.push(horizontal.toFixed(1) + "," + vertical.toFixed(1));
  }
  return coordinates.join(" ");
}

/*
 * 计算五维风味雷达的坐标轴终点与文字标签位置
 * 参数 centerX 和 centerY 为圆心，maxRadius 为半径
 * 返回包含轴线终点与标签坐标的对象数组
 */
function buildRadarAxisLines(centerX, centerY, maxRadius) {
  var list = [];
  var total = TASTE_DIMENSIONS.length;
  var index = 0;
  for (index = 0; index < total; index = index + 1) {
    var dim = TASTE_DIMENSIONS[index];
    var angle = radarAngle(index, total);
    var endX = centerX + Math.cos(angle) * maxRadius;
    var endY = centerY + Math.sin(angle) * maxRadius;
    var labelX = centerX + Math.cos(angle) * (maxRadius + TASTE_RADAR.horizontalGap);
    var labelY = centerY + Math.sin(angle) * (maxRadius + TASTE_RADAR.verticalGap);
    list.push({
      key: dim.key,
      label: dim.label,
      x: endX.toFixed(1),
      y: endY.toFixed(1),
      labelX: labelX.toFixed(1),
      labelY: labelY.toFixed(1)
    });
  }
  return list;
}
