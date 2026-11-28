const fs = require('fs');
const path = require('path');
const {
  withEntitlementsPlist,
  withXcodeProject,
  withDangerousMod,
} = require('@expo/config-plugins');

const APP_GROUP_ID = 'group.com.naor823.WorldSports';
const WIDGET_NAME = 'WorldSportsLockWidget';
const WIDGET_BUNDLE_SUFFIX = 'LockWidget';
const DEFAULT_MAIN_BUNDLE_ID = 'com.naor823.WorldSports';

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function writeIfChanged(filePath, content) {
  ensureDir(path.dirname(filePath));
  if (!fs.existsSync(filePath) || fs.readFileSync(filePath, 'utf8') !== content) {
    fs.writeFileSync(filePath, content, 'utf8');
  }
}

function getWidgetInfoPlistXml() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>$(DEVELOPMENT_LANGUAGE)</string>
  <key>CFBundleDisplayName</key>
  <string>Joined Radar Match</string>
  <key>CFBundleExecutable</key>
  <string>$(EXECUTABLE_NAME)</string>
  <key>CFBundleIdentifier</key>
  <string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>$(PRODUCT_NAME)</string>
  <key>CFBundlePackageType</key>
  <string>$(PRODUCT_BUNDLE_PACKAGE_TYPE)</string>
  <key>CFBundleShortVersionString</key>
  <string>$(MARKETING_VERSION)</string>
  <key>CFBundleVersion</key>
  <string>$(CURRENT_PROJECT_VERSION)</string>
  <key>NSExtension</key>
  <dict>
    <key>NSExtensionPointIdentifier</key>
    <string>com.apple.widgetkit-extension</string>
  </dict>
</dict>
</plist>
`;
}

function getWidgetEntitlementsXml() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>com.apple.security.application-groups</key>
  <array>
    <string>${APP_GROUP_ID}</string>
  </array>
</dict>
</plist>
`;
}

function getBridgeSwiftCode() {
  return `import Foundation
import React
import WidgetKit

@objc(LockWidgetBridge)
class LockWidgetBridge: NSObject {
  @objc(setMatchPayload:key:appGroup:widgetKind:resolver:rejecter:)
  func setMatchPayload(
    _ payload: String?,
    key: String,
    appGroup: String,
    widgetKind: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard let defaults = UserDefaults(suiteName: appGroup) else {
      reject("APP_GROUP_ERROR", "Unable to open UserDefaults for App Group: \\(appGroup)", nil)
      return
    }

    if let payload = payload, !payload.isEmpty {
      defaults.set(payload, forKey: key)
    } else {
      defaults.removeObject(forKey: key)
    }

    defaults.synchronize()

    if #available(iOS 14.0, *) {
      if !widgetKind.isEmpty {
        WidgetCenter.shared.reloadTimelines(ofKind: widgetKind)
      } else {
        WidgetCenter.shared.reloadAllTimelines()
      }
    }

    resolve(true)
  }

  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }
}
`;
}

function getBridgeObjCCode() {
  return `#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(LockWidgetBridge, NSObject)

RCT_EXTERN_METHOD(
  setMatchPayload:(NSString * _Nullable)payload
  key:(NSString *)key
  appGroup:(NSString *)appGroup
  widgetKind:(NSString *)widgetKind
  resolver:(RCTPromiseResolveBlock)resolve
  rejecter:(RCTPromiseRejectBlock)reject
)

@end
`;
}

function ensureBridgingHeader(platformProjectRoot, appName) {
  const appDir = path.join(platformProjectRoot, appName);
  const bridgingHeaderPath = path.join(appDir, `${appName}-Bridging-Header.h`);
  const content = `#import <React/RCTBridgeModule.h>
`;
  writeIfChanged(bridgingHeaderPath, content);
  return `${appName}/${appName}-Bridging-Header.h`;
}

function withAppGroupEntitlement(config) {
  return withEntitlementsPlist(config, (mod) => {
    const existingGroups = Array.isArray(mod.modResults['com.apple.security.application-groups'])
      ? mod.modResults['com.apple.security.application-groups']
      : [];
    if (!existingGroups.includes(APP_GROUP_ID)) {
      mod.modResults['com.apple.security.application-groups'] = [...existingGroups, APP_GROUP_ID];
    }
    return mod;
  });
}

function withCopyWidgetFiles(config) {
  return withDangerousMod(config, [
    'ios',
    async (mod) => {
      const projectRoot = mod.modRequest.projectRoot;
      const platformProjectRoot = mod.modRequest.platformProjectRoot;
      const appName = mod.modRequest.projectName || 'WorldSports';

      const sourceSwift = path.join(projectRoot, 'widgets', 'ios', `${WIDGET_NAME}.swift`);
      if (!fs.existsSync(sourceSwift)) {
        throw new Error(`Missing Swift widget source file at: ${sourceSwift}`);
      }

      const widgetDir = path.join(platformProjectRoot, WIDGET_NAME);
      ensureDir(widgetDir);
      fs.copyFileSync(sourceSwift, path.join(widgetDir, `${WIDGET_NAME}.swift`));
      writeIfChanged(path.join(widgetDir, 'Info.plist'), getWidgetInfoPlistXml());
      writeIfChanged(path.join(widgetDir, `${WIDGET_NAME}.entitlements`), getWidgetEntitlementsXml());

      const appDir = path.join(platformProjectRoot, appName);
      ensureDir(appDir);
      writeIfChanged(path.join(appDir, 'LockWidgetBridge.swift'), getBridgeSwiftCode());
      writeIfChanged(path.join(appDir, 'LockWidgetBridge.m'), getBridgeObjCCode());
      ensureBridgingHeader(platformProjectRoot, appName);

      return mod;
    },
  ]);
}

function safeAddSourceFile(xcodeProject, filePathInIos, targetUuid, groupUuid) {
  try {
    if (targetUuid) {
      xcodeProject.addSourceFile(filePathInIos, { target: targetUuid }, groupUuid);
    } else {
      xcodeProject.addSourceFile(filePathInIos, {}, groupUuid);
    }
  } catch (_) {}
}

function readTeamFromEasJson(projectRoot) {
  try {
    const easPath = path.join(projectRoot, 'eas.json');
    if (!fs.existsSync(easPath)) return null;
    const raw = JSON.parse(fs.readFileSync(easPath, 'utf8'));
    const buildProfiles = raw?.build || {};
    for (const profileName of Object.keys(buildProfiles)) {
      const iosCfg = buildProfiles[profileName]?.ios;
      if (iosCfg?.appleTeamId) return iosCfg.appleTeamId;
    }
  } catch (_) {}
  return null;
}

function findMainDevelopmentTeam(configurations, mainBundleId, projectRoot) {
  let detectedTeam = null;
  Object.keys(configurations).forEach((key) => {
    const item = configurations[key];
    if (!item || !item.buildSettings) return;
    const bundleId = String(item.buildSettings.PRODUCT_BUNDLE_IDENTIFIER || '').replace(/^"|"$/g, '');
    if (bundleId === mainBundleId && item.buildSettings.DEVELOPMENT_TEAM) {
      detectedTeam = String(item.buildSettings.DEVELOPMENT_TEAM).replace(/^"|"$/g, '');
    }
  });
  if (detectedTeam) return detectedTeam;
  return readTeamFromEasJson(projectRoot);
}

function withWidgetXcodeConfiguration(config) {
  return withXcodeProject(config, (mod) => {
    const xcodeProject = mod.modResults;
    const appName = mod.modRequest.projectName || 'WorldSports';
    const targetName = WIDGET_NAME;
    const mainBundleId = mod.ios?.bundleIdentifier || DEFAULT_MAIN_BUNDLE_ID;
    const widgetBundleId = `${mainBundleId}.${WIDGET_BUNDLE_SUFFIX}`;
    const deploymentTarget = mod.ios?.deploymentTarget || '16.0';
    const mainGroupKey = xcodeProject.getFirstProject().firstProject.mainGroup;
    const mainTargetUuid = xcodeProject.getFirstTarget()?.uuid;

    const mainAppGroup = xcodeProject.pbxGroupByName(appName);
    const appGroupUuid = mainAppGroup?.uuid || mainGroupKey;
    safeAddSourceFile(xcodeProject, `${appName}/LockWidgetBridge.swift`, mainTargetUuid, appGroupUuid);
    safeAddSourceFile(xcodeProject, `${appName}/LockWidgetBridge.m`, mainTargetUuid, appGroupUuid);

    const bridgingHeaderRelPath = ensureBridgingHeader(mod.modRequest.platformProjectRoot, appName);
    const configurations = xcodeProject.pbxXCBuildConfigurationSection();
    const mainTeam = findMainDevelopmentTeam(configurations, mainBundleId, mod.modRequest.projectRoot);

    Object.keys(configurations).forEach((key) => {
      const item = configurations[key];
      if (!item || !item.buildSettings) return;
      const bundleId = String(item.buildSettings.PRODUCT_BUNDLE_IDENTIFIER || '').replace(/^"|"$/g, '');

      if (bundleId === mainBundleId) {
        item.buildSettings.SWIFT_OBJC_BRIDGING_HEADER = bridgingHeaderRelPath;
        item.buildSettings.SWIFT_VERSION = item.buildSettings.SWIFT_VERSION || '5.0';
      }

      if (bundleId === widgetBundleId) {
        item.buildSettings.IPHONEOS_DEPLOYMENT_TARGET = deploymentTarget;
        item.buildSettings.SWIFT_VERSION = '5.0';
        item.buildSettings.INFOPLIST_FILE = `${targetName}/Info.plist`;
        item.buildSettings.CODE_SIGN_ENTITLEMENTS = `${targetName}/${targetName}.entitlements`;
        item.buildSettings.TARGETED_DEVICE_FAMILY = '"1"';
        item.buildSettings.SKIP_INSTALL = 'YES';
        item.buildSettings.APPLICATION_EXTENSION_API_ONLY = 'YES';
        item.buildSettings.PRODUCT_NAME = `"$(TARGET_NAME)"`;
        item.buildSettings.CODE_SIGN_STYLE = 'Automatic';
        if (mainTeam) {
          item.buildSettings.DEVELOPMENT_TEAM = mainTeam;
        }
      }
    });

    if (xcodeProject.pbxTargetByName(targetName)) {
      return mod;
    }

    const widgetGroup = xcodeProject.addPbxGroup(
      [
        `${targetName}/${targetName}.swift`,
        `${targetName}/Info.plist`,
        `${targetName}/${targetName}.entitlements`,
      ],
      targetName,
      targetName
    );
    xcodeProject.addToPbxGroup(widgetGroup.uuid, mainGroupKey);

    const target = xcodeProject.addTarget(
      targetName,
      'app_extension',
      targetName,
      widgetBundleId
    );

    if (target?.uuid) {
      xcodeProject.addBuildPhase([], 'PBXFrameworksBuildPhase', 'Frameworks', target.uuid, 'app_extension', targetName);
      xcodeProject.addBuildPhase([], 'PBXResourcesBuildPhase', 'Resources', target.uuid, 'app_extension', targetName);
      xcodeProject.addBuildPhase([], 'PBXSourcesBuildPhase', 'Sources', target.uuid, 'app_extension', targetName);

      safeAddSourceFile(
        xcodeProject,
        `${targetName}/${targetName}.swift`,
        target.uuid,
        widgetGroup.uuid
      );

      if (mainTargetUuid) {
        xcodeProject.addTargetDependency(mainTargetUuid, [target.uuid]);
      }
    }

    return mod;
  });
}

module.exports = function withLockScreenWidget(config) {
  config = withAppGroupEntitlement(config);
  config = withCopyWidgetFiles(config);
  config = withWidgetXcodeConfiguration(config);
  return config;
};