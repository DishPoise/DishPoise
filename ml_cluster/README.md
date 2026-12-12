# GPU 集群训练与数据处理规划

本目录用于存放后续在 LabFlow GPU 集群上运行的数据清洗脚本、模型训练配置与端侧量化导出工具。

## 计划接入的开源数据集

1. **菜谱结构化语料**：`Anduin2017/HowToCook`（JSON 化精准克重库）+ `XiaChuFang Recipe Corpus`（百万级中餐菜谱）+ `CookBook-KG`
2. **食物成分表**：`Sanotsu/china-food-composition-data`（《中国食物成分表》第 6 版）
3. **调料密度换算**：`Fluxcotech/conversion-tables` + FAO/INFOODS 密度表
4. **推荐模型训练**：`Food.com Recipes and Interactions`（预训练双塔排序架构）+ 中餐多维风味标签对齐

## 模型路线

- **任务一：口味偏好双塔神经网络（TasteTwoTowerNet）**
  - 输入：用户历史评分序列与风味偏好向量 + 菜谱食材/调味/耗时特征
  - 输出：菜品匹配分，导出为轻量化 ONNX / MNN 模型部署至 OPPO 手机端侧
- **任务二：超市价签 OCR 折算与果蔬新鲜度轻量分类（后续扩展）**
  - 基于 `VegFru` + Kaggle Fresh/Rotten 数据集微调 MobileNet/轻量视觉模型
