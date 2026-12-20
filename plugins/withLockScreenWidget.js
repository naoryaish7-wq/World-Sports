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
const DEFAULT_TEAM_ID = 'YZW4P92V77';

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function writeIfChanged(filePath, content) {
  ensureDir(path.dirname(filePath));
  if (!fs.existsSync(filePath) || fs.readFileSync(filePath, 'utf8') !== content) {
    fs.writeFileSync(filePath, content, 'utf8');
  }
}

function stripQuotes(value) {
  return String(value || '').replace(/^"|"$/g, '').trim();
}

function quoteXcodeSetting(value) {
  const clean = stripQuotes(value);
  return `"${clean}"`;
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

function getSourcesBuildPhaseForTarget(xcodeProject, targetUuid) {
  const nativeTargets = xcodeProject.pbxNativeTargetSection();
  const target = nativeTargets[targetUuid];
  if (!target) return null;

  const sourcesPhases = xcodeProject.hash.project.objects.PBXSourcesBuildPhase || {};
  const phaseUuid = (target.buildPhases || [])
    .map((bp) => bp.value)
    .find((id) => Boolean(sourcesPhases[id]));

  if (phaseUuid) {
    return { uuid: phaseUuid, phase: sourcesPhases[phaseUuid] };
  }

  const created = xcodeProject.addBuildPhase([], 'PBXSourcesBuildPhase', 'Sources', targetUuid);
  const newPhaseUuid = created?.uuid;
  if (newPhaseUuid && sourcesPhases[newPhaseUuid]) {
    return { uuid: newPhaseUuid, phase: sourcesPhases[newPhaseUuid] };
  }

  return null;
}

function ensureFrameworksForTarget(xcodeProject, targetUuid) {
  if (!targetUuid) return;
  const frameworks = ['WidgetKit.framework', 'SwiftUI.framework'];
  frameworks.forEach((fwName) => {
    try {
      xcodeProject.addFramework(fwName, {
        target: targetUuid,
        link: true,
        customFramework: false,
      });
    } catch (_) {}
  });
}

function ensureSourceInTarget(xcodeProject, fullRelPathFromIos, targetUuid, groupUuid) {
  if (!targetUuid) return;
  const sourcesInfo = getSourcesBuildPhaseForTarget(xcodeProject, targetUuid);
  if (!sourcesInfo) return;

  const fileName = path.basename(fullRelPathFromIos);
  const buildFiles = xcodeProject.pbxBuildFileSection() || {};
  const fileRefs = xcodeProject.pbxFileReferenceSection() || {};

  const alreadyLinked = (sourcesInfo.phase.files || []).some((entry) => {
    const bf = buildFiles[entry.value];
    if (!bf || !bf.fileRef) return false;
    const fr = fileRefs[bf.fileRef];
    const refPath = stripQuotes(fr?.path);
    return refPath.endsWith(fileName);
  });

  if (alreadyLinked) return;

  const addedFile = xcodeProject.addSourceFile(
    fullRelPathFromIos,
    { target: targetUuid },
    groupUuid
  );

  if (addedFile && addedFile.uuid) {
    sourcesInfo.phase.files = sourcesInfo.phase.files || [];
    const existsInPhase = sourcesInfo.phase.files.some((f) => f.value === addedFile.uuid);
    if (!existsInPhase) {
      sourcesInfo.phase.files.push({
        value: addedFile.uuid,
        comment: `${fileName} in Sources`,
      });
    }
  }
}

function ensureEmbedExtensionPhase(xcodeProject, mainTargetUuid, widgetTarget) {
  if (!mainTargetUuid || !widgetTarget?.uuid) return;

  const nativeTargets = xcodeProject.pbxNativeTargetSection();
  const mainTarget = nativeTargets[mainTargetUuid];
  const widgetNativeTarget = nativeTargets[widgetTarget.uuid];
  if (!mainTarget || !widgetNativeTarget) return;

  const productFileRef = widgetNativeTarget.productReference;
  if (!productFileRef) return;

  const copyFilesSection = xcodeProject.hash.project.objects.PBXCopyFilesBuildPhase || {};
  let embedPhaseUuid = (mainTarget.buildPhases || [])
    .map((bp) => bp.value)
    .find((id) => copyFilesSection[id] && Number(copyFilesSection[id].dstSubfolderSpec) === 13);

  if (!embedPhaseUuid) {
    const createdPhase = xcodeProject.addBuildPhase(
      [],
      'PBXCopyFilesBuildPhase',
      'Embed App Extensions',
      mainTargetUuid,
      'app_extension'
    );
    embedPhaseUuid = createdPhase?.uuid;
  }

  if (!embedPhaseUuid || !copyFilesSection[embedPhaseUuid]) return;

  const embedPhase = copyFilesSection[embedPhaseUuid];
  embedPhase.files = embedPhase.files || [];

  const buildFiles = xcodeProject.pbxBuildFileSection() || {};
  const alreadyEmbedded = embedPhase.files.some((entry) => {
    const bf = buildFiles[entry.value];
    return bf && bf.fileRef === productFileRef;
  });

  if (!alreadyEmbedded) {
    const embedBuildFileUuid = xcodeProject.generateUuid();
    buildFiles[embedBuildFileUuid] = {
      isa: 'PBXBuildFile',
      fileRef: productFileRef,
      fileRef_comment: `${WIDGET_NAME}.appex`,
      settings: { ATTRIBUTES: ['RemoveHeadersOnCopy'] },
    };
    buildFiles[`${embedBuildFileUuid}_comment`] = `${WIDGET_NAME}.appex in Embed App Extensions`;

    embedPhase.files.push({
      value: embedBuildFileUuid,
      comment: `${WIDGET_NAME}.appex in Embed App Extensions`,
    });
  }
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

function findTeamId(configurations, mainBundleId, projectRoot) {
  let detectedTeam = null;
  Object.keys(configurations).forEach((key) => {
    const item = configurations[key];
    if (!item || !item.buildSettings) return;
    const bundleId = stripQuotes(item.buildSettings.PRODUCT_BUNDLE_IDENTIFIER);
    if (bundleId === mainBundleId && item.buildSettings.DEVELOPMENT_TEAM) {
      detectedTeam = stripQuotes(item.buildSettings.DEVELOPMENT_TEAM);
    }
  });
  return detectedTeam || readTeamFromEasJson(projectRoot) || DEFAULT_TEAM_ID;
}

function getTargetConfigKeysByUuid(xcodeProject, targetUuid) {
  const keys = new Set();
  if (!targetUuid) return keys;
  const nativeTargets = xcodeProject.pbxNativeTargetSection();
  const configLists = xcodeProject.pbxXCConfigurationList();
  const targetObj = nativeTargets[targetUuid];
  if (targetObj?.buildConfigurationList) {
    const configList = configLists[targetObj.buildConfigurationList];
    (configList?.buildConfigurations || []).forEach((cfgEntry) => {
      if (cfgEntry?.value) keys.add(cfgEntry.value);
    });
  }
  return keys;
}

function getTargetConfigKeys(xcodeProject, targetName) {
  const keys = new Set();
  const nativeTargets = xcodeProject.pbxNativeTargetSection();
  Object.keys(nativeTargets).forEach((targetKey) => {
    const targetObj = nativeTargets[targetKey];
    if (!targetObj || typeof targetObj !== 'object') return;
    if (stripQuotes(targetObj.name) === targetName) {
      getTargetConfigKeysByUuid(xcodeProject, targetKey).forEach((k) => keys.add(k));
    }
  });
  return keys;
}

function applyWidgetBuildSettings(settings, { deploymentTarget, targetName, widgetBundleId, teamId, isRelease }) {
  settings.SDKROOT = 'iphoneos';
  settings.ARCHS = 'arm64';
  settings.ONLY_ACTIVE_ARCH = isRelease ? 'NO' : 'YES';
  settings.IPHONEOS_DEPLOYMENT_TARGET = deploymentTarget;
  settings.SWIFT_VERSION = '5.0';
  settings.INFOPLIST_FILE = quoteXcodeSetting(`${targetName}/Info.plist`);
  settings.CODE_SIGN_ENTITLEMENTS = quoteXcodeSetting(`${targetName}/${targetName}.entitlements`);
  settings.TARGETED_DEVICE_FAMILY = '"1"';
  settings.SKIP_INSTALL = 'YES';
  settings.APPLICATION_EXTENSION_API_ONLY = 'YES';
  settings.PRODUCT_NAME = '"$(TARGET_NAME)"';
  settings.PRODUCT_BUNDLE_IDENTIFIER = quoteXcodeSetting(widgetBundleId);
  settings.LD_RUNPATH_SEARCH_PATHS = '"$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks"';
  settings.CODE_SIGN_STYLE = 'Automatic';
  settings.DEVELOPMENT_TEAM = teamId;
}

function withWidgetXcodeConfiguration(config) {
  return withXcodeProject(config, (mod) => {
    const xcodeProject = mod.modResults;
    const appName = mod.modRequest.projectName || 'WorldSports';
    const targetName = WIDGET_NAME;
    const mainBundleId = mod.ios?.bundleIdentifier || DEFAULT_MAIN_BUNDLE_ID;
    const widgetBundleId = `${mainBundleId}.${WIDGET_BUNDLE_SUFFIX}`;
    const deploymentTarget = mod.ios?.deploymentTarget || '16.4';
    const mainGroupKey = xcodeProject.getFirstProject().firstProject.mainGroup;
    const mainTargetUuid = xcodeProject.getFirstTarget()?.uuid;

    const mainAppGroup = xcodeProject.pbxGroupByName(appName);
    const appGroupUuid = mainAppGroup?.uuid || mainGroupKey;
    ensureSourceInTarget(xcodeProject, `${appName}/LockWidgetBridge.swift`, mainTargetUuid, appGroupUuid);
    ensureSourceInTarget(xcodeProject, `${appName}/LockWidgetBridge.m`, mainTargetUuid, appGroupUuid);

    const bridgingHeaderRelPath = ensureBridgingHeader(mod.modRequest.platformProjectRoot, appName);

    let widgetTarget = xcodeProject.pbxTargetByName(targetName);
    if (!widgetTarget) {
      widgetTarget = xcodeProject.addTarget(
        targetName,
        'app_extension',
        targetName,
        widgetBundleId
      );
    }

    if (widgetTarget?.uuid) {
      const nativeTargets = xcodeProject.pbxNativeTargetSection();
      if (nativeTargets[widgetTarget.uuid] && !nativeTargets[widgetTarget.uuid].productType) {
        nativeTargets[widgetTarget.uuid].productType = '"com.apple.product-type.app-extension"';
      }

      let widgetGroup = xcodeProject.pbxGroupByName(targetName);
      if (!widgetGroup) {
        widgetGroup = xcodeProject.addPbxGroup([], targetName, targetName);
        if (widgetGroup?.uuid) {
          const pbxGroups = xcodeProject.hash.project.objects.PBXGroup || {};
          if (pbxGroups[widgetGroup.uuid]) {
            delete pbxGroups[widgetGroup.uuid].path;
          }
          xcodeProject.addToPbxGroup(widgetGroup.uuid, mainGroupKey);
        }
      }

      ensureSourceInTarget(
        xcodeProject,
        `${targetName}/${targetName}.swift`,
        widgetTarget.uuid,
        widgetGroup?.uuid || mainGroupKey
      );

      ensureFrameworksForTarget(xcodeProject, widgetTarget.uuid);

      const verifySources = getSourcesBuildPhaseForTarget(xcodeProject, widgetTarget.uuid);
      if (!verifySources || !verifySources.phase.files || verifySources.phase.files.length === 0) {
        throw new Error(
          `[withLockScreenWidget] Failed to attach ${targetName}.swift to ${targetName} PBXSourcesBuildPhase.`
        );
      }

      if (mainTargetUuid) {
        try {
          xcodeProject.addTargetDependency(mainTargetUuid, [widgetTarget.uuid]);
        } catch (_) {}
      }

      ensureEmbedExtensionPhase(xcodeProject, mainTargetUuid, widgetTarget);
    }

    const configurations = xcodeProject.pbxXCBuildConfigurationSection();
    const teamId = findTeamId(configurations, mainBundleId, mod.modRequest.projectRoot);
    const mainConfigKeys = getTargetConfigKeysByUuid(xcodeProject, mainTargetUuid);
    const widgetConfigKeys = getTargetConfigKeys(xcodeProject, targetName);

    Object.keys(configurations).forEach((key) => {
      const item = configurations[key];
      if (!item || !item.buildSettings) return;
      const bundleId = stripQuotes(item.buildSettings.PRODUCT_BUNDLE_IDENTIFIER);

      if (mainConfigKeys.has(key) || bundleId === mainBundleId) {
        item.buildSettings.SWIFT_OBJC_BRIDGING_HEADER = quoteXcodeSetting(bridgingHeaderRelPath);
        item.buildSettings.SWIFT_VERSION = item.buildSettings.SWIFT_VERSION || '5.0';
        if (!item.buildSettings.DEVELOPMENT_TEAM) {
          item.buildSettings.DEVELOPMENT_TEAM = teamId;
        }
      }

      if (widgetConfigKeys.has(key) || bundleId === widgetBundleId) {
        const isRelease = String(item.name || '').toLowerCase().includes('release');
        applyWidgetBuildSettings(item.buildSettings, {
          deploymentTarget,
          targetName,
          widgetBundleId,
          teamId,
          isRelease,
        });
      }
    });

    return mod;
  });
}

module.exports = function withLockScreenWidget(config) {
  config = withAppGroupEntitlement(config);
  config = withCopyWidgetFiles(config);
  config = withWidgetXcodeConfiguration(config);
  return config;
};