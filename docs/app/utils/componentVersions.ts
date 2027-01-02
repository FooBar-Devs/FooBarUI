// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Component versions
// Each component has its own semver, independent of the app version (utils/versionHistory.ts).
//
//   major   breaking change: renamed or moved (new tag name), removed or renamed prop, slot or event, changed layout
//   minor   new capability (prop, slot, variant, behaviour) that keeps existing usages working
//   patch   bug fix only
//
// since    the app version the component first appeared in
// file     path relative to app/components (guides: relative to docs/app/pages, helpers: relative to app)
//
// wip      work in progress: added, but not yet reviewed in detail (0.x; the docs mark it). The file's first line says it too;
//          after the review remove both and set the version to 1.0.0
//
// Starting numbers come from the version history: 1.0.0 at introduction, +1 minor for every later release that improved
// the component, +1 patch for a fix-only release, +1 major when it was moved or renamed.
//
// When you change a component, bump it here AND in the `<!-- @version x.y.z -->` comment on the first line of its file
// (a helper: `// @version x.y.z`; npm run versions:check verifies both match). Child components (e.g. panels/Group.vue) are versioned with their
// parent and only carry a `<!-- @version-of Parent -->` comment.
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface ComponentVersion {
    version: string;
    since: string;
    file: string;
    wip?: boolean;
}

export const componentVersions = {
    // Inputs
    InputsText:                { version: '1.4.1', since: '0.2.0',  file: 'inputs/Text.vue'                    },
    InputsTextArea:            { version: '1.4.0', since: '0.4.0',  file: 'inputs/TextArea.vue'                },
    InputsNumber:              { version: '1.4.1', since: '0.5.0',  file: 'inputs/Number.vue'                  },
    InputsDate:                { version: '1.1.2', since: '0.29.0', file: 'inputs/Date.vue'                    },
    InputsCheckBox:            { version: '1.4.2', since: '0.4.0',  file: 'inputs/CheckBox.vue'                },
    InputsRadioGroup:          { version: '1.4.1', since: '0.21.0', file: 'inputs/RadioGroup.vue'              },
    InputsDropdown:            { version: '1.7.0', since: '0.2.0',  file: 'inputs/Dropdown.vue'                },
    InputsColor:               { version: '1.5.2', since: '0.2.0',  file: 'inputs/Color.vue'                   },
    InputsFile:                { version: '1.4.2', since: '0.21.0', file: 'inputs/File.vue'                    },
    InputsListPicker:          { version: '1.2.2', since: '0.22.0', file: 'inputs/ListPicker.vue'              },
    InputsMarkdown:            { version: '1.2.1', since: '0.25.0', file: 'inputs/Markdown.vue'                },
    InputsMarkdownEditor:      { version: '1.2.1', since: '0.25.0', file: 'inputs/MarkdownEditor.vue'          },
    InputsMonacoEditorWrapper: { version: '1.0.1', since: '0.25.0', file: 'inputs/MonacoEditorWrapper.vue'     },
    InputsRating:              { version: '1.0.0', since: '0.30.3', file: 'inputs/rating/Rating.vue' },
    InputsChipPicker:          { version: '1.0.0', since: '0.30.3', file: 'inputs/chip-picker/ChipPicker.vue' },

    // Input helpers
    InputsHelpersInputWrapper: { version: '2.2.1', since: '0.5.0',  file: 'inputs/helpers/InputWrapper.vue'    },
    InputsHelpersLabel:        { version: '2.0.0', since: '0.2.0',  file: 'inputs/helpers/Label.vue'           },
    InputsHelpersMessages:     { version: '1.2.0', since: '0.18.0', file: 'inputs/helpers/Messages.vue'        },
    InputsHelpersHint:         { version: '1.2.0', since: '0.18.0', file: 'inputs/helpers/Hint.vue'            },
    InputsHelpersErrorMessage: { version: '2.1.0', since: '0.2.0',  file: 'inputs/helpers/ErrorMessage.vue'    },

    // Buttons
    ButtonsButton:             { version: '2.1.1', since: '0.2.0',  file: 'buttons/Button.vue'                 },
    ButtonsToggleButton:       { version: '2.2.0', since: '0.2.0',  file: 'buttons/ToggleButton.vue'           },
    ButtonsTabs:               { version: '1.7.0', since: '0.19.0', file: 'buttons/Tabs.vue'                   },
    ButtonsCollapseButton:     { version: '2.1.0', since: '0.2.0',  file: 'buttons/CollapseButton.vue'         },
    ButtonsHistory:            { version: '1.0.0', since: '0.30.8', file: 'buttons/History.vue'                },
    ButtonsCopyButton:         { version: '1.0.0', since: '0.30.8', file: 'buttons/copy-button/CopyButton.vue' },
    ButtonsDownload:           { version: '0.1.0', since: '0.30.8', file: 'buttons/Download.vue', wip: true },

    // Text
    TextMark:                  { version: '1.2.0', since: '0.14.0', file: 'text/Mark.vue'                      },
    TextLine:                  { version: '1.1.0', since: '0.4.0',  file: 'text/Line.vue'                      },
    TextPing:                  { version: '1.0.0', since: '0.30.3', file: 'text/Ping.vue' },

    // Motion
    MotionCollapse:            { version: '1.0.0', since: '0.30.3', file: 'motion/collapse/Collapse.vue' },
    MotionAccordion:           { version: '1.0.0', since: '0.30.7', file: 'motion/Accordion.vue' },
    MotionSwap:                { version: '1.0.0', since: '0.30.3', file: 'motion/swap/Swap.vue' },
    MotionSwapText:            { version: '1.1.0', since: '0.30.7', file: 'motion/SwapText.vue' },
    MotionSteps:               { version: '1.0.0', since: '0.30.7', file: 'motion/Steps.vue' },

    // Data
    DataLoading:               { version: '1.0.4', since: '0.30.3', file: 'data/loading/Loading.vue' },
    DataProgressBar:           { version: '1.2.1', since: '0.30.3', file: 'data/ProgressBar.vue' },
    DataProgressCircle:        { version: '1.0.0', since: '0.30.3', file: 'data/ProgressCircle.vue' },
    DataCountdown:             { version: '1.0.0', since: '0.30.3', file: 'data/countdown/Countdown.vue' },
    DataActivityGrid:          { version: '1.0.1', since: '0.30.3', file: 'data/activity-grid/ActivityGrid.vue' },

    // Containers
    ContainersBlock:           { version: '4.1.1', since: '0.17.0', file: 'containers/Block.vue'               },
    ContainersCard:            { version: '1.0.0', since: '0.20.0', file: 'containers/Card.vue'                },
    ContainersBGEffect:        { version: '2.1.0', since: '0.4.0',  file: 'containers/BGEffect.vue'            },
    ContainersResizableDiv:    { version: '2.1.1', since: '0.5.0',  file: 'containers/ResizableDiv.vue'        },
    ContainersPanels:          { version: '1.4.0', since: '0.21.0', file: 'containers/Panels.vue'              },
    ContainersPanelsMenu:      { version: '1.0.0', since: '0.30.9', file: 'containers/PanelsMenu.vue'          },
    ContainersImagePreview:    { version: '1.3.0', since: '0.4.0',  file: 'containers/ImagePreview.vue'        },
    ContainersImageLightbox:   { version: '1.3.3', since: '0.19.0', file: 'containers/ImageLightbox.vue'       },
    ContainersVideoPreview:    { version: '1.0.1', since: '0.25.0', file: 'containers/VideoPreview.vue'        },
    ContainersSettingsPopover: { version: '1.0.0', since: '0.25.0', file: 'containers/SettingsPopover.vue'     },
    ContainersResizeHandle:    { version: '1.0.0', since: '0.30.3', file: 'containers/ResizeHandle.vue' },
    ContainersImageCrop:       { version: '1.0.0', since: '0.30.8', file: 'containers/ImageCrop.vue' },
    ContainersTextSearch:      { version: '1.0.0', since: '0.30.9', file: 'containers/TextSearch.vue' },
    ContainersMediaGallery:    { version: '1.0.1', since: '0.30.3', file: 'containers/media-gallery/MediaGallery.vue' },

    // App (feedback, theming, app features)
    AppPopups:                 { version: '1.3.4', since: '0.4.0',  file: 'app/popups/Popups.vue'              },
    AppPromptDialog:           { version: '2.1.3', since: '0.20.0', file: 'app/PromptDialog.vue'               },
    AppTooltip:                { version: '1.2.0', since: '0.4.0',  file: 'app/Tooltip.vue'                    },
    AppContextMenu:            { version: '1.2.0', since: '0.21.0', file: 'app/context-menu/ContextMenu.vue'   },
    AppTutorial:               { version: '1.1.3', since: '0.20.0', file: 'app/Tutorial.vue'                   },
    AppBackground:             { version: '2.0.1', since: '0.5.0',  file: 'app/Background.vue'                 },
    AppSettings:               { version: '1.8.7', since: '0.2.0',  file: 'app/settings/Settings.vue'          },
    AppQuickActions:           { version: '1.5.1', since: '0.2.0',  file: 'app/QuickActions.vue'               },
    AppRunner:                 { version: '1.1.3', since: '0.20.0', file: 'app/Runner.vue'                     },
    AppReportBugDialog:        { version: '1.0.3', since: '0.20.0', file: 'app/report-bug/ReportBugDialog.vue' },
    AppVersionHistoryDialog:   { version: '2.4.9', since: '0.20.0', file: 'app/VersionHistoryDialog.vue'       },
    AppDebugger:               { version: '1.4.4', since: '0.20.0', file: 'app/debugger/Debugger.vue'          },
    AppNavigation:             { version: '1.0.0', since: '0.30.3', file: 'app/navigation/Navigation.vue' },
    AppPagePanels:             { version: '1.0.0', since: '0.30.3', file: 'app/PagePanels.vue' },
    AppLeaveDialog:            { version: '1.0.0', since: '0.30.9', file: 'app/LeaveDialog.vue' },
    AppSaveBar:                { version: '1.0.0', since: '0.30.9', file: 'app/SaveBar.vue' },
    AppPageLoading:            { version: '1.0.0', since: '0.30.3', file: 'app/PageLoading.vue' },
    AppImageCropDialog:        { version: '1.0.0', since: '0.30.3', file: 'app/ImageCropDialog.vue' },
    Logo:                      { version: '1.0.0', since: '0.7.0',  file: 'Logo.vue'                           },
} as const satisfies Record<string, ComponentVersion>;

// Guides: docs pages that describe rules or systems rather than one component. Versioned the same way
// (major: a rule changes so existing code breaks it, minor: new rule or section, patch: correction);
// `file` is relative to app/pages and carries the same `<!-- @version x.y.z -->` comment.
export const guideVersions = {
    GuideUI:                   { version: '1.2.2', since: '0.18.0', file: 'components/guidelines/ui.vue'       },
    GuideCode:                 { version: '1.3.0', since: '0.18.0', file: 'components/guidelines/code.vue'     },
    GuideI18n:                 { version: '1.0.0', since: '0.20.0', file: 'components/guidelines/i18n.vue'     },
    GuideThemes:               { version: '1.1.0', since: '0.20.0', file: 'components/app/themes.vue'          },
    GuideThemeContrast:        { version: '2.6.5', since: '0.26.0', file: 'components/app/themecontrast.vue'   },
} as const satisfies Record<string, ComponentVersion>;

// Helpers (functions): the number covers everything on the helper's docs page; the file is its main one
export const helperVersions = {
    useDraftHistory:           { version: '1.1.0', since: '0.30.3', file: 'composables/useDraftHistory.ts'     },
    useLeaveGuard:             { version: '1.0.0', since: '0.30.3', file: 'composables/useLeaveGuard.ts'       },
    usePanelsLayout:           { version: '1.0.0', since: '0.30.3', file: 'composables/usePanelsLayout.ts'     },
    copyText:                  { version: '1.0.0', since: '0.30.3', file: 'utils/clipboard.ts'                 },
    downloadFile:              { version: '1.0.0', since: '0.30.3', file: 'utils/downloadFile.ts'              },
    markText:                  { version: '1.0.0', since: '0.30.3', file: 'utils/text/markText.ts'             },
    openAreaMenu:              { version: '1.1.0', since: '0.30.3', file: 'utils/contextMenuArea.ts'           },
    useAppUpdate:              { version: '1.0.0', since: '0.30.3', file: 'composables/useAppUpdate.ts'        },
} as const satisfies Record<string, ComponentVersion>;

export type VersionedComponent = keyof typeof componentVersions;
export type VersionedGuide = keyof typeof guideVersions;
export type VersionedHelper = keyof typeof helperVersions;
