# 上海大学选课助手

上海大学教务选课页的 Tampermonkey 脚本。支持按课程号查课、按教师和时间筛选教学班，并在确认登录失效后停止查询和选课。

## 安装

1. 在 Chrome 或 Edge 安装 [Tampermonkey](https://www.tampermonkey.net/)，在扩展详情中启用「允许用户脚本」。[Tampermonkey 权限说明](https://www.tampermonkey.net/faq.php?q=Q209)
2. 下载 [v1.0.0 安装脚本](https://github.com/ChristinaSaikoy/shu-course-assistant/releases/download/v1.0.0/shu-course-assistant.user.js)。打开油猴「管理面板 → 实用工具 → 从文件导入」，选择下载的 .user.js。装过实验版的用户先关闭油猴里的旧条目。
3. 自己登录[上海大学教务系统](https://jwxt.shu.edu.cn/)，进入「自主选课」，确认右上角出现助手面板。

## 一句话让AI帮你装

把下面这句话复制给你的 AI 助手：

> 请帮我在 Chrome 或 Edge 安装上海大学选课助手 v1.0.0（https://github.com/ChristinaSaikoy/shu-course-assistant/releases/tag/v1.0.0），检查 Tampermonkey 权限并导入 .user.js，需要确认安装或登录教务系统时由我操作，最终确认选课页能显示助手面板。

## 使用

- 添加完整课程号，可填写教师和时间条件。只想选某个时段时，时间可填完整关键词，如“星期五第3-4节”。
- 先在教务页手动查询一门课，再点「展开目标并逐班检查」核对教学班。在学校开放选课后，由你手动开始，也可以自行设置定时。
- 助手遵循教务页面的开放时间和可选状态。换班和退课请在教务系统里自行办理。若提示登录失效，重新登录、刷新页面后再启动。

## 来源与许可

基于 [ceilf6/Auto_courseGrabber](https://github.com/ceilf6/Auto_courseGrabber) 修改，按 [MIT 许可证](LICENSE) 发布。
