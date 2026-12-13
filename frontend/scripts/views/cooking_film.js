/* 做法页和专注模式共用播放器，烹饪计时器独立运行 */
function createCookingFilm() {
  var clipFolder = "assets/motions/";
  var visibleFoodLimit = 2;
  var unitLimit = 5;
  var halfSpeed = 0.5;
  var lessons = [
    { title: "小火微沸", motion: "simmer", heat: "小火" },
    { title: "中火平煎", motion: "sear", heat: "中火" },
    { title: "大火烧开", motion: "boil", heat: "大火" },
    { title: "关火焖制", motion: "rest", heat: "关火" }
  ];

  /* 每个步骤分别记录用户选中的短片和播放状态 */
  function createFilmState() {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return {
      angleTop: false,
      partIndex: 0,
      manual: "",
      manualHeat: "",
      lessons: lessons,
      slow: false,
      paused: reduced,
      onScreen: false,
      movieUrl: "",
      loading: false,
      revision: 0,
      playing: false,
      failed: false,
      missingPicture: false,
      showAmounts: false,
      savedTime: 0,
      selectedFood: "",
      motionNames: Object.keys(MOTION_GUIDES),
      guides: MOTION_GUIDES,
      references: HEAT_REFERENCES
    };
  }

  /* 按步骤拆解出动作，按顺序展示，缺少步骤时允许手动查找 */
  function sequence() {
    return buildCookingSequence(this.step);
  }

  /* 手动选片时按所选动作和火力生成示范 */
  function currentClip() {
    if (this.manual) {
      return makeCookingClip(this.manual, this.manualHeat, "");
    }
    return this.sequence[this.partIndex] || null;
  }

  /* 根据视角选择对应视频和静态封面，只有当前一段会被加载 */
  function fileStem() {
    if (!this.clip) {
      return "";
    }
    var name = clipFolder + this.clip.name;
    if (this.angleTop) {
      name = name + "_top";
    }
    return name;
  }

  /* 在播放器顶部按顺序列出每次转火 */
  function heatOrder() {
    var labels = [];
    for (var index = 0; index < this.sequence.length; index = index + 1) {
      var heat = this.sequence[index].heat;
      if (heat.onStove && (heat.level || heat.label === "关火")) {
        if (labels[labels.length - 1] !== heat.label) {
          labels.push(heat.label);
        }
      }
    }
    return labels;
  }

  /* 释放当前短片的内存，旧的读取请求不再更新新步骤 */
  function clearMovie() {
    this.revision = this.revision + 1;
    this.loading = false;
    this.playing = false;
    if (this.movieUrl.startsWith("blob:")) {
      URL.revokeObjectURL(this.movieUrl);
    }
    this.movieUrl = "";
  }

  /* 一次只读取当前短片，离线预览服务不支持分段请求时也能定位到同一帧 */
  async function loadMovie() {
    if (!this.onScreen || !this.fileStem || this.loading || this.movieUrl || this.failed) {
      return;
    }
    var revision = this.revision;
    var file = this.fileStem + ".mp4";
    this.loading = true;
    if (window.location.protocol === "file:") {
      this.movieUrl = file;
      this.loading = false;
      return;
    }
    try {
      var response = await fetch(file);
      if (!response.ok) {
        throw new Error("动作示范不可用");
      }
      var content = await response.blob();
      if (revision === this.revision) {
        this.movieUrl = URL.createObjectURL(content);
      }
    } catch (error) {
      if (revision === this.revision) {
        this.failed = true;
      }
    } finally {
      if (revision === this.revision) {
        this.loading = false;
      }
    }
  }

  /* 切换视角或进入下一段时重新绑定媒体 */
  function switchMovie() {
    this.missingPicture = false;
    this.failed = false;
    this.clearMovie();
    this.loadMovie();
  }

  /* 只有进入可视区域才解码，滚动离开后暂停 */
  function observeFilm() {
    if (window.IntersectionObserver) {
      this.viewer = new IntersectionObserver(this.trackVisibility);
      this.viewer.observe(this.$el);
    } else {
      this.onScreen = true;
      this.loadMovie();
    }
    document.addEventListener("visibilitychange", this.syncPlayback);
  }

  /* 退出本步骤时清理监听，避免两个视频同时运行 */
  function releaseFilm() {
    if (this.viewer) {
      this.viewer.disconnect();
    }
    document.removeEventListener("visibilitychange", this.syncPlayback);
    if (this.$refs.movie) {
      this.$refs.movie.pause();
    }
    this.clearMovie();
  }

  /* 仅在画面可见时自动播放，用户主动暂停的状态优先 */
  function trackVisibility(entries) {
    this.onScreen = entries[entries.length - 1].isIntersecting;
    this.loadMovie();
    this.syncPlayback();
  }

  /* 对照当前页面和播放状态更新短片，浏览器拒绝自动播放时提供手动按钮 */
  async function syncPlayback() {
    var video = this.$refs.movie;
    if (!video || this.failed) {
      return;
    }
    if (!this.onScreen || document.hidden || this.paused) {
      video.pause();
      this.playing = false;
      return;
    }
    video.muted = true;
    try {
      await video.play();
      if (video === this.$refs.movie) {
        this.playing = !video.paused;
      }
    } catch (error) {
      if (video === this.$refs.movie && error.name !== "AbortError") {
        this.paused = true;
        this.playing = false;
      }
    }
  }

  /* 新片载入后恢复同一动作的时间点和播放速度 */
  function onReady(event) {
    var video = event.target;
    if (video !== this.$refs.movie) {
      return;
    }
    if (this.savedTime > 0) {
      video.currentTime = this.savedTime;
      this.savedTime = 0;
    }
    this.applySpeed();
    this.syncPlayback();
  }

  /* 切换镜头时记录当前帧，切换动作时从头开始 */
  function changeAngle(top) {
    if (this.angleTop === top) {
      return;
    }
    if (this.$refs.movie) {
      this.savedTime = this.$refs.movie.currentTime;
    }
    this.failed = false;
    this.angleTop = top;
  }

  /* 将选中的倍速应用到视频 */
  function applySpeed() {
    if (this.$refs.movie) {
      var rate = 1;
      if (this.slow) {
        rate = halfSpeed;
      }
      this.$refs.movie.playbackRate = rate;
    }
  }

  /* 在正常播放和半速观察之间切换 */
  function toggleSpeed() {
    this.slow = !this.slow;
    this.applySpeed();
  }

  /* 暂停或继续当前动作 */
  function togglePlayback() {
    this.paused = !this.paused;
    this.syncPlayback();
  }

  /* 重新播放这一段，原有的视角和速度保持不变 */
  function replay() {
    this.paused = false;
    this.savedTime = 0;
    if (this.$refs.movie) {
      this.$refs.movie.currentTime = 0;
      this.syncPlayback();
    }
  }

  /* 切换当前烹饪步骤内的动作短片 */
  function choosePart(index) {
    this.manual = "";
    this.manualHeat = "";
    this.failed = false;
    this.savedTime = 0;
    this.partIndex = index;
    this.$nextTick(this.replay);
  }

  /* 按顺序播放同一步里的多段动作 */
  function finishSegment() {
    if (this.paused || !this.onScreen || document.hidden) {
      return;
    }
    if (this.manual || this.sequence.length < 2 || this.heatOrder.length > 1) {
      this.replay();
      return;
    }
    this.choosePart((this.partIndex + 1) % this.sequence.length);
  }

  /* 选片库只影响当前画面，回到自动模式时恢复本步的第一段 */
  function chooseManual(name, exampleHeat) {
    this.manual = name;
    this.manualHeat = exampleHeat || "";
    this.partIndex = 0;
    this.savedTime = 0;
    this.failed = false;
    this.$refs.choices.open = false;
    this.$nextTick(this.showSelectedClip);
  }

  /* 等长列表收起后再滚到演示区，避免选中靠后的动作时看不到画面 */
  function showSelectedClip() {
    this.$el.scrollIntoView({ block: "start" });
    this.replay();
  }

  /* 解码失败时保留静态插图和动作说明 */
  function onVideoError() {
    this.failed = true;
    this.playing = false;
  }

  /* 视频与同角度封面都缺失时，保留文字和其他视角入口 */
  function onPictureError() {
    this.missingPicture = true;
  }

  /* 优先展示原文提到的食材，展开后可核对整份菜谱 */
  function relevantFoods() {
    if (this.additions && this.additions.length) {
      return this.additions;
    }
    var foods = ingredientsForStep(this.step, this.items);
    if (!foods.length) {
      foods = this.items;
    }
    return foods.slice(0, visibleFoodLimit);
  }

  /* 缩略视图只占两行，避免长清单挡住下一步 */
  function shownFoods() {
    if (this.showAmounts) {
      return this.items;
    }
    return this.relevantFoods;
  }

  /* 切换食材范围时关闭展开的量具说明 */
  function toggleAmounts() {
    this.showAmounts = !this.showAmounts;
    this.selectedFood = "";
  }

  /* 点开某一项查看一份量具的换算依据 */
  function toggleFood(item) {
    if (this.selectedFood === item.id) {
      this.selectedFood = "";
    } else {
      this.selectedFood = item.id;
    }
  }

  /* 每格代表一份量具或一个食材，数量较多时直接读文字 */
  function unitBars(item) {
    if (!item.unitCount || item.unitCount > unitLimit) {
      return [];
    }
    var bars = [];
    for (var index = 0; index < Math.ceil(item.unitCount); index = index + 1) {
      var ratio = Math.min(1, item.unitCount - index);
      bars.push(Math.round(ratio * 100) + "%");
    }
    return bars;
  }

  return {
    template: "#cooking-film-template",
    props: ["step", "items", "servings", "pictures", "unknownBase", "additions"],
    data: createFilmState,
    mounted: observeFilm,
    beforeUnmount: releaseFilm,
    watch: { fileStem: switchMovie },
    computed: {
      sequence: sequence, clip: currentClip, fileStem: fileStem, heatOrder: heatOrder,
      relevantFoods: relevantFoods, shownFoods: shownFoods
    },
    methods: {
      clearMovie: clearMovie,
      showSelectedClip: showSelectedClip,
      loadMovie: loadMovie,
      trackVisibility: trackVisibility, syncPlayback: syncPlayback, onReady: onReady,
      onPictureError: onPictureError,
      changeAngle: changeAngle, applySpeed: applySpeed, toggleSpeed: toggleSpeed,
      togglePlayback: togglePlayback, replay: replay, choosePart: choosePart,
      finishSegment: finishSegment, chooseManual: chooseManual, onVideoError: onVideoError,
      toggleAmounts: toggleAmounts, toggleFood: toggleFood, unitBars: unitBars
    }
  };
}
