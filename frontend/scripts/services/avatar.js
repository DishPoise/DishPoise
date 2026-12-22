// 限制选图的体积和分辨率，保存时只保留正方形缩略图
var AVATAR_RULES = {
  inputMegabytes: 12,
  maxPixels: 32000000,
  side: 192,
  qualities: [0.85, 0.7, 0.5, 0.35],
  maxText: 32768,
  formats: ["image/jpeg", "image/png", "image/webp"]
};

/* 本机和云端都只接收 JPEG 缩略图，拒绝远程链接和其他格式 */
function validAvatar(value) {
  if (typeof value !== "string" || value.length > AVATAR_RULES.maxText) {
    return "";
  }
  if (!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+[=]{0,2}$/.test(value)) {
    return "";
  }
  return value;
}

/* 从照片中央取正方形，重新绘制以去掉原图的位置和相机信息 */
function cropAvatar(image) {
  var width = image.naturalWidth;
  var height = image.naturalHeight;
  if (!width || !height || width * height > AVATAR_RULES.maxPixels) {
    throw new Error("请选择分辨率小一些的照片");
  }
  var edge = Math.min(width, height);
  var left = (width - edge) / 2;
  var top = (height - edge) / 2;
  var canvas = document.createElement("canvas");
  var size = AVATAR_RULES.side;
  canvas.width = size;
  canvas.height = size;
  var context = canvas.getContext("2d");
  context.fillStyle = "#fffefa";
  context.fillRect(0, 0, size, size);
  context.drawImage(image, left, top, edge, edge, 0, 0, size, size);
  for (var quality of AVATAR_RULES.qualities) {
    var photo = validAvatar(canvas.toDataURL("image/jpeg", quality));
    if (photo) {
      return photo;
    }
  }
  throw new Error("照片压缩失败，请换一张");
}

/* 选图时只更新草稿，离开页面或重新选择后忽略旧的解码结果 */
async function chooseAvatar(event) {
  var input = event.target;
  var file = input.files[0];
  input.value = "";
  if (!file || this.savingProfile || this.readingAvatar) {
    return;
  }
  if (!AVATAR_RULES.formats.includes(file.type) || !file.size || file.size > AVATAR_RULES.inputMegabytes * 1024 * 1024) {
    vant.showToast("请选择 " + AVATAR_RULES.inputMegabytes + " MB 以内的 JPG、PNG 或 WebP 图片");
    return;
  }
  var draft = this.profileDraft;
  var url = URL.createObjectURL(file);
  this.readingAvatar = true;
  try {
    var image = new Image();
    image.src = url;
    await image.decode();
    if (draft === this.profileDraft && this.profileSubPage === "settings") {
      draft.avatarPhoto = cropAvatar(image);
    }
  } catch (error) {
    if (draft === this.profileDraft && this.profileSubPage === "settings") {
      vant.showToast("无法读取这张照片，请换一张");
    }
  } finally {
    URL.revokeObjectURL(url);
    this.readingAvatar = false;
  }
}
