---
note: true
slug: "geely-l6-wechat"
note_date: "2026-12-13"
title: "银河 L6 车载微信适配：从 PAL 异常到方向盘双键语音"
category: "车机研究"
summary: "G733 实车实验：悬浮窗故障、私有 Binder、原生语音事件、音频仲裁和长按阈值。"
icon: "signal"
status: "实车研究"
---
## 最新版本：V3 RC3（预发布）

**发布时间：2026 年 12 月 13 日 18:07（北京时间）。** 两键最短长按从 1500 ms 缩短至 1350 ms，松开触发，原车短按及停车、登录、音频等检查保持不变。RC2 有实车功能正常反馈；RC3 的 70 项 DEX 模拟测试已通过，尚未实车验收。

[GitHub Release](https://github.com/SuperMuscleMan/GeelyCarWeChat/releases/tag/v3.0.0-rc3) · [构建源码下载](https://github.com/SuperMuscleMan/GeelyCarWeChat/releases/download/v3.0.0-rc3/GeelyCarWeChat-v3.0.0-rc3-build-source.zip) · [校验清单](https://github.com/SuperMuscleMan/GeelyCarWeChat/releases/download/v3.0.0-rc3/SHA256SUMS.txt) · [Review](https://github.com/SuperMuscleMan/GeelyCarWeChat/releases/download/v3.0.0-rc3/RC3-Review.txt) · [项目源码](https://github.com/SuperMuscleMan/GeelyCarWeChat)

第三方 APK 分发授权未核实。原件信息及校验指纹如下。

- 原件：`wechat_car_L6_V3_RC3.apk`（45,389,477 字节）
- SHA-256：`49b1e5c840653c99edc272e8c3e7e1b7c9ab7202699b7868090f11a42511c8da`
- 安装提示：原 RC3 与 RC2 签名证书一致；自行签名的文件通常不能覆盖安装。只在停车、P 挡、零车速下验证。不宣称支持行车语音，也不把模拟测试当作实车验收。

## 01 最终效果与边界

本次实验不是把手机版微信搬上车机，而是适配腾讯原生车载微信的语音交互方式。RC2 已得到实车功能正常的反馈；RC3 将长按阈值由 1500 ms 缩至 1350 ms，待实车回归。

| 实体按键 | 原车短按 | 适配长按 |
| --- | --- | --- |
| 星号键 | 360 全景 | 微信唤醒／确认 |
| 右侧左下角键 | 保留原车 | 微信取消／退出 |
| 原车语音键 | DuerOS | HiCar |
| 滚轮 OK | 保留原车 | 保留备用 |

当前版本仅限停车、P 挡、零车速下测试，未开放行车语音。原始第三方微信含尚未完整审计的 Hook，不代表腾讯或吉利官方支持。没有把功能正常的反馈当作完整的原车安全回归或账号安全证明。

## 02 车型及环境

2024 款银河 L6，ECARX G733，Flyme Auto 2.3.1 / Android 11。通过 ADB、Bugjaeger 获取系统服务及 Logcat，静态检查二进制 Manifest、DEX 方法与指令；Java 编写独立适配核心，Python 构建新增 DEX。

研究基线为第三方修改版 `车载微信-适配竖屏.apk`（1.0.9）。六份原车 APK 仅用于分析，不修改系统服务。

| 文件 | 研究重点 |
| --- | --- |
| HardKeyService.apk | 硬件键码、Binder 回调 |
| oneOS_InputService.apk | 短按、长按及业务分发 |
| oneOS_VRMiddlewareService.apk | 语音广播及原车助手 |
| ECarXCarService.apk | 车辆服务及硬件接口 |
| XSFEASCoreService.apk | 厂商开放接口线索 |
| XSFCarService.apk | 车辆状态及语音策略 |

初始第三方微信 APK 的 SHA-256：`6504fb641d942121b695b2dc806cd3eed10807c718bc31f6e0da31a73f1088e6`。私有接口及方法偏移与固件、APK 版本相关，不能认为其他车型通用。

## 03 安装与竖屏适配

最初安装腾讯 CDN 线索中的 1.0.13，启动显示 PAL 绑定服务异常。PAL 是客户端依赖的汽车平台适配层，APK 能安装不代表底层接口兼容。

尝试第三方 1.0.9 后，授权后无界面；修改启动逻辑后能够扫码，但登录后崩溃。Logcat 给出了原因：

```text
WindowManager$BadTokenException:
permission denied for window type 2038
at com.tencent.mm.ui.LauncherUI.Xk(SourceFile:1790)
```

2038 对应 TYPE_APPLICATION_OVERLAY。登录界面与登录后的浮窗不是同一种窗口，因此登录成功不等于已经具备浮窗权限。用下列只读命令检查：

```sh
appops get com.tencent.mm SYSTEM_ALERT_WINDOW
```

本车标准悬浮窗设置页面不可解析，隔离测试环境授权后浮窗恢复。重新安装后可能需要再次核查权限，不能把旧崩溃当成新模块故障。V2 修改了竖屏资源尺寸，记录中有 26 处调整。实际 V2 安装包后期未取得，所以 DIAG 依据旧记录重建，不是 V2 的逐字节升级。未经完整安全审计的第三方微信不适合使用主力账号。

## 04 原车按键系统：监听不等于拦截

起初 getevent 只看到 QVM 虚拟触摸屏、键盘；进一步检查系统服务和 APK，发现 HardKeyAdapterService 是导出的 Binder 服务，回调由 RemoteCallbackList 保存。可以通过只读命令缩小候选范围：

```sh
service list | grep -Ei 'key|input|voice|ecarx'
pm list packages -f | grep -Ei 'hardkey|inputservice|ecarx|baidu.iov.sal'
```

服务描述符：`com.autolink.adapterbinder.IHardKeyService`；回调描述符：`com.autolink.adapterbinder.IHardKeyCallback`。

| 接口 | 事务编号 |
| --- | --- |
| registerHardKeyEvent | 1 |
| unregisterHardKeyEvent | 2 |
| onKeyPressed / onKeyReleased / onKeyCanceled | 1 / 2 / 3 |

分发器忽略回调 boolean 返回值，因此订阅成功不意味着返回 true 就能消费按键。原车按键继续分发给自身业务。静态偏移线索（HardKeyService.apk 的 classes.dex）：onBind 0x144ab4、registerHardKeyEvent 0x144a3c、onKeyEvent 0x144bfc。具体调用权限以实际固件为准。

oneOS_InputService 的语音短按发送 `ecarx.intent.action.ECARX_KEY_RVOICEASSIST_EVENT`，编号 200231，action=0。实际发送代码没有指定目标包名，是普通广播。原车 VRMiddleware 接收并进入助手逻辑。Logcat 的 cmp 字段只是已解析的接收组件，不能据此认定发送时是显式广播。

## 05 对照开源项目，排除不兼容接口

- [DiPlay PR #626](https://github.com/shihabal3amri/DiPlay/pull/626/files)：语音键编号同为 200231，但依赖 InputService 返回 IInputManager Binder。G733 同名 onBind() 返回 null，检查的五个 APK 没有对应 AIDL 类型，不能直接移植。
- [GInputBridge](https://github.com/Salat39/GInputBridge)：厂商 SDK 及键码研究线索，未完成 G733 兼容性验证。
- [FlymeAuto_NeteaseMusicHelper](https://github.com/Monster-qianmu/FlymeAuto_NeteaseMusicHelper)：银河 L7 通过日志观察和状态判断实现媒体适配，提示观察与拦截应分别研究。

原车 InputService 使用 com.ecarx.xui.adaptapi.input.Input.requestKeysInterception / abandonKeysInterception；已取得的 APK 不足以确定普通应用授权和独占优先级。没有抢占原车回调或禁用原厂助手。

## 06 L6KeyProbe：先验证最小能力

独立探针不需要网络、麦克风、悬浮窗权限，不修改按键路由。前台注册动态广播与 Binder，退出时注销。实车看到：

```text
Binder register transaction OK
BINDER key=200231 DOWN
BINDER key=200231 UP
BROADCAST key=200231 action=0
```

两次长按仅看到 DOWN，随后出现 session START。车主确认 HiCar 跳转导致探针离开前台，因此不能将缺少 UP 归因于硬件漏报。正式代码应在取消、解绑、断连时清空状态。两个监听通道均已验证，最终选 Binder 作为业务来源，广播作为诊断，避免重复触发。

## 07 双键方案：不再争抢语音键

原车语音键短按 DuerOS、长按 HiCar。研究独占路由成本高，且会产生原车冲突。重新分析 HardKeyService 与 oneOS_InputService，发现：

| 实体键 | Android 键码 | 厂商键码 |
| --- | ---: | ---: |
| 星号 | 17 | 119 |
| 右侧左下角 | 6 | 200082 |
| 语音键 | — | 200231 |

星号配置 360 全景时，代码短按分支调用 AVM，长按未调用该功能。实车确认星号、左下角及滚轮 OK 长按均为空闲操作，随后日志确认两键实际编号。

| 测试样本 | 左下角长按（ms） | 星号长按（ms） |
| --- | ---: | ---: |
| 第一组 | 5521 | 5820 |
| 第二组 | 6427 | 6519 |
| 第三组 | 6793 | 7074 |

六组初始实车按压全部超过早期 5000 ms 上限，故上限调整至 8000 ms。DIAG 又收到七组完整 DOWN/UP（1781–4757 ms）。原厂星号长按判定约在 1242–1245 ms。

## 08 微信语音入口：一次性广播的局限

原生 SystemLaunchReceiver 接收 com.tencent.KEY_CODE_MESSAGING 后将进程级静态字段 aAP 从 true 改为 false。检查两份 DEX 未发现其他直接恢复写入。实车首次能够语音识别，说“取消”后关闭悬浮窗；第二次广播无响应，与静态分析吻合。

沿 Handler 追踪到内部 hardware.a 事件分发器（原始 classes.dex 0x3dc6d4）。原生 hardware.b 的字段组合 (1,2) 表示短按确认，(1,3) 表示长按取消。适配层只将手势翻译为原生事件，保留后续登录、语音状态和发送确认，不直接调用消息发送接口，不修改一次性启动标志。

原包部分不支持车速的分支默认返回零，未知不等于静止，因此新增适配使用独立、真实的车况检查。

## 09 工程集成与安全状态

```text
HardKeyAdapterService -> Binder callback
 -> Handler 串行化 -> DOWN/UP 配对
 -> 长按过滤、去重、会话检查
 -> 车辆状态、登录、窗口及音频检查
 -> 原生确认或取消事件
```

DIAG 实车回调来自不同 Binder 线程，必须串行处理状态机。用单调时钟计时，去重间隔 350 ms，松开触发；孤立 UP、CANCEL、过期及重复事件不触发。取消后等待窗口和录音状态变化，避免会话重入。原生分发返回不等同于语音识别、消息发送或资源释放完成。

RC1 使用标准 Android Automotive 车辆接口，实车成功读取 P 挡与新鲜零车速。这排除了必须使用私有车况接口的猜测。未知车况仍拒绝，不伪造车速或修改原厂安全判断。

## 10 音频阻塞：RC1 到 RC2

RC1 日志：

```text
15:26:37.987 LONG accepted; checking parked state
15:26:38.056 VehicleReader: P gear and fresh zero speed
15:26:38.059 BLOCK: audio busy/unknown
```

适配器要求 getActiveRecordingConfigurations() 为空，但 DuerOS 存在常驻录音。15:35 快照显示唯一活跃录音是 com.baidu.che.codriver，source 6 (VOICE_RECOGNITION)，没有通话，系统 AUDIO_MODE_NORMAL，微信无活动录音及焦点。该快照晚于最初 BLOCK，不能认定每次拒绝都由此分支造成。

历史微信会话两次建立、移除录音轨道并释放 patch，之后放弃焦点：录音时间为 15:28:51.520–15:28:53.419 和 15:29:41.954–15:29:47.119。证明这两次会话释放有效，不证明每次都成功。

停车诊断：

```sh
logcat -d -v threadtime -s L6V3:V AndroidRuntime:E
dumpsys audio
dumpsys media.audio_policy
dumpsys media.audio_flinger
```

本车 dumpsys audio 发生数组越界，需交叉检查音频策略及轨道。RC2 允许空录音列表或单一 client/effective source 均为 6 的配置进入原生音频仲裁，保留通话、静音、会话、未知状态等检查。source 6 不等于助手空闲，不主动抢占麦克风。RC2 用户反馈功能正常。

参考：[Android 音频输入共享](https://developer.android.com/media/platform/sharing-audio-input)、[AAOS 音频焦点](https://source.android.com/docs/automotive/audio/audio-focus)。

## 11 长按响应优化

RC2 最短 1500 ms；用户期望减半至 750 ms。原车星号约 1245 ms 才判定长按，750 ms 松开可能同时触发 360 全景。由于多播回调不能消费系统按键，RC3 选择 1350 ms（缩短 10%），上限 8000 ms，松开触发。左下角原厂阈值未单独测定，需继续停车回归。

## 12 版本与证据

| 版本 | 实现 | 验证 |
| --- | --- | --- |
| V1/V2 | 启动、悬浮窗与竖屏 | 早期实车反馈 |
| L6KeyProbe | 两通道订阅 | 实车截图 |
| V3-DIAG | 进程内监听 | 7 组完整事件 |
| RC1 | 原生分发与停车门控 | 47 项 DEX 模拟；音频阻塞 |
| RC2 | 音频兼容 | 61 项 DEX 模拟；实车反馈正常 |
| RC3 | 1350 ms | 70 项 DEX 模拟；实车待测 |

APK 进行了 ZIP CRC、DEX 校验与 V1/V2 签名密码学检查。模拟测试不是 ART 实际运行测试，更不是道路安全认证。RC3 除签名外只更改 classes3.dex，签名与 RC2 一致。构建环境缺官方 SDK，使用自研 DEX 生成器，未来应迁移到标准工具链。

## 13 复现与后续

复现顺序：核对固件和输入 APK 指纹 → 只读监听 → 独立语音验证 → 非冲突手势 → 音频资源回归 → 停车验收。不用关闭原车助手、全局按键拦截或伪造零车速规避冲突。

独立项目 [GeelyCarWeChat](https://github.com/SuperMuscleMan/GeelyCarWeChat) 已创建；原始厂商程序及私钥不在公开文章分发。下一步验证 RC3、原车主动语音状态和高优先级音频，研究符合 [CarUxRestrictions](https://developer.android.com/reference/android/car/drivingstate/CarUxRestrictions) 的免手持语音模式。未验证之前保留停车门控。

本次实践最重要的思路是把问题拆成可独立验证的实验，不把“收到事件”“调用返回”“业务完成”混为一谈。非冲突手势比强行接管系统语音键更简单，也避免破坏原车功能。

## APK 下载

[下载车载微信 APK（蓝奏云）](https://wwame.lanzoub.com/iRHtF4jkoomj)

提取密码：`etb9`
