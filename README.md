# Tefnut

Tefnut 是一个基于 Expo Router 和 React Native 的 iOS/Android 客户端，提供登录、种子列表、内嵌浏览器和设置功能。

当前版本：`1.1.1`  
Expo SDK：`58`  
iOS Bundle Identifier：`com.cosz.tefnut-pure`  
Android Package：`com.cosz.tefnutpure`

## 环境要求

- macOS
- Node.js（建议使用项目团队统一版本）
- npm
- Xcode，以及对应版本的 iOS Simulator SDK
- CocoaPods
- Apple Developer 账号、有效的 Development/Distribution Certificate 和 Provisioning Profile

安装依赖：

```bash
npm install
```

检查 Expo 配置：

```bash
npx expo config --type public
```

## 项目结构

```text
app/                 Expo Router 页面和布局
  index.tsx          根路由，重定向到 /home
  home/              首页和登录/种子列表
  browser/           内嵌浏览器
  settings/          设置页
components/          可复用 UI 和业务组件
hooks/               React Hooks
store/               Zustand 全局状态
utils/               网络请求、地址解析等工具
assets/              图标和图片资源
ios/                 Expo prebuild 生成的 iOS 原生工程
android/             Expo prebuild 生成的 Android 原生工程
```

## 开发运行

启动 Metro：

```bash
npm run dev
```

启动 iOS：

```bash
npm run ios
```

启动 Android：

```bash
npm run android
```

如果 Metro 缓存异常，可以清理缓存后重新启动：

```bash
npx expo start -c
```

## 修改 Expo 配置后重新生成原生工程

当修改了 `app.json`、Expo 插件、SDK 版本、原生权限或原生依赖时，应重新执行 prebuild：

```bash
npx expo prebuild --platform ios
```

如果只希望生成原生目录、不重新安装 npm 依赖：

```bash
npx expo prebuild --platform ios --no-install
```

然后安装 CocoaPods：

```bash
cd ios
pod install
cd ..
```

注意：`expo prebuild` 可能会重写 `ios/` 和 `android/` 中由生成器管理的文件。对原生工程的手工修改应尽量通过 `app.json`、Config Plugin 或可重复执行的脚本维护。

## iOS 使用 Xcode 打包

以下是本项目推荐的完整打包流程。顺序是先执行 Expo prebuild，再用 Xcode 配置签名、Archive，最后按需要整理 Payload。

### 1. 重新生成 iOS 工程

在项目根目录执行：

```bash
npx expo prebuild --platform ios
cd ios
pod install
open Tefnut.xcworkspace
```

必须打开 `Tefnut.xcworkspace`，不要直接打开 `Tefnut.xcodeproj`，否则可能缺少 CocoaPods 集成。

### 2. 选择签名团队

在 Xcode 中：

1. 选择左侧项目 `Tefnut`。
2. 选择 `Tefnut` target。
3. 打开 `Signing & Capabilities`。
4. 勾选 `Automatically manage signing`。
5. 在 `Team` 中选择自己的 Apple Developer Team。
6. 确认 Bundle Identifier 唯一且与开发者账号中的 App ID 一致。
7. Debug 和 Release 配置都检查一次。

如果使用手动签名，需要分别为 Debug/Release 配置正确的证书和 provisioning profile。没有有效签名证书时，可以生成 Archive，但无法得到可正常安装的实机 IPA。

### 3. 选择 Archive 配置并归档

1. 在 Xcode 顶部 Scheme 中选择 `Tefnut`。
2. 将运行目标切换为 `Any iOS Device (arm64)` 或 `Generic iOS Device`。
3. 确认 `Build Configuration` 为 `Release`。
4. 执行菜单 `Product -> Clean Build Folder`。
5. 执行 `Product -> Archive`。

归档成功后，Xcode 会打开 Organizer。选择刚生成的 Archive，点击 `Distribute App`，按照用途选择：

- `Development`：开发设备安装。
- `Ad Hoc`：已登记设备安装。
- `App Store Connect`：上传 App Store Connect/TestFlight。
- `Custom`：自定义导出选项。

优先使用 Organizer 的 `Distribute App` 导出 IPA，因为它会正确处理签名、嵌入 Provisioning Profile 和 Entitlements。

## Archive 后整理 Payload 生成 IPA

只有在确实需要手工整理 IPA 内容时才使用此流程。手工修改 App 包后，原有签名通常会失效；如果修改了 App 内文件，必须重新签名，否则实机安装后可能无法启动。

### 方式 A：从已导出的 `.app` 生成 IPA

假设已从 Organizer 导出或取得：

```text
Tefnut.app
```

在临时目录执行：

```bash
rm -rf /private/tmp/tefnut-ipa
mkdir -p /private/tmp/tefnut-ipa/Payload
cp -R /path/to/Tefnut.app /private/tmp/tefnut-ipa/Payload/
cd /private/tmp/tefnut-ipa
zip -qry Tefnut.ipa Payload
```

生成文件：

```text
/private/tmp/tefnut-ipa/Tefnut.ipa
```

### 方式 B：从 `.xcarchive` 的 Products 目录生成 IPA

Archive 内的 App 通常位于：

```text
Tefnut.xcarchive/Products/Applications/Tefnut.app
```

执行：

```bash
ARCHIVE="/path/to/Tefnut.xcarchive"
WORK_DIR="/private/tmp/tefnut-ipa"

rm -rf "$WORK_DIR"
mkdir -p "$WORK_DIR/Payload"
cp -R "$ARCHIVE/Products/Applications/Tefnut.app" "$WORK_DIR/Payload/"

cd "$WORK_DIR"
zip -qry Tefnut.ipa Payload
```

### 手工修改 Payload 后重新签名

如果修改过 `Payload/Tefnut.app` 内的文件，需要使用与 provisioning profile 匹配的签名身份重新签名。示例：

```bash
codesign --deep --force --verbose \
  --sign "Apple Distribution: Your Name (TEAMID)" \
  --entitlements /path/to/entitlements.plist \
  Payload/Tefnut.app

codesign --verify --deep --strict --verbose=2 Payload/Tefnut.app
zip -qry Tefnut-resigned.ipa Payload
```

实际签名时应优先使用 Xcode Organizer 导出流程，避免遗漏 Framework、PlugIns 或嵌套 bundle 的签名。可以先检查本机可用身份：

```bash
security find-identity -v -p codesigning
```

如果显示 `0 valid identities found`，说明当前机器没有可用签名身份，手工生成的 IPA 不能作为正常实机安装包。

## 构建验证

验证生产 JS bundle 是否可以生成：

```bash
npx expo export --platform ios --clear --output-dir /private/tmp/tefnut-export
```

验证 TypeScript：

```bash
npx tsc --noEmit
```

查看当前依赖与 SDK 是否匹配：

```bash
npx expo install --check
```

## 常见问题

### 实机安装后白屏或提示 `This screen doesn't exist`

确认已包含根路由 `app/index.tsx`，并且重新执行了 prebuild、Archive。安装新包前建议删除设备上的旧版本。

### 出现 `No script URL provided`

这通常表示 Debug 构建跳过了 JS bundle，且设备没有连接 Metro。可以启动：

```bash
npx expo start --dev-client
```

或者确保 `ios/.xcode.env.local` 中取消了 `SKIP_BUNDLING`，再从 Xcode 重新构建。

### Archive 阶段 `EPERM` 或 `PhaseScriptExecution failed`

检查 Xcode 的 User Script Sandboxing。Expo Bundle React Native 脚本需要写入构建目录；如果项目配置了 `ENABLE_USER_SCRIPT_SANDBOXING = YES`，应在 target 的 Debug/Release 配置中关闭，或通过项目的可重复配置方式设置。

### IPA 可以导出但实机无法打开

检查以下项目：

- IPA 是否使用有效的 Apple 签名证书。
- Provisioning Profile 是否包含目标设备。
- Bundle Identifier 是否与 App ID 一致。
- 修改 Payload 后是否重新签名。
- 是否把 `.app` 放在 IPA 根目录的 `Payload/` 下。

## 版本信息

修改版本时同时更新：

- `app.json` 中的 `expo.version`
- `app.json` 中的 `expo.ios.buildNumber`
- `package.json` 的 `version`

修改后重新执行 `npx expo prebuild --platform ios`，再通过 Xcode Archive，确保原生工程中的版本信息同步。
