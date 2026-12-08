import { Button, type ButtonProps, type ButtonSize } from "../../../index";
import { languageForPath, type CodeLanguage } from "../../../chat";

// The app tsc -b check owns this consumer fixture, as with status-panel-public-api.
// Each directive must become unused if a removed value or erased type returns.
// @ts-expect-error CopyableText was removed from the core consumer API.
export type { CopyableText } from "../../../index";
// @ts-expect-error Calendar was removed from the core consumer API.
export type { Calendar } from "../../../index";
// @ts-expect-error MenuItem was removed from the core consumer API.
export type { MenuItem } from "../../../index";
// @ts-expect-error PopoverAnchor was removed from the core consumer API.
export type { PopoverAnchor } from "../../../index";
// @ts-expect-error PopoverArrow was removed from the core consumer API.
export type { PopoverArrow } from "../../../index";
// @ts-expect-error PopoverClose was removed from the core consumer API.
export type { PopoverClose } from "../../../index";
// @ts-expect-error CopyableTextProps was removed from the core consumer API.
export type { CopyableTextProps } from "../../../index";
// @ts-expect-error CalendarProps was removed from the core consumer API.
export type { CalendarProps } from "../../../index";
// @ts-expect-error MenuItemProps was removed from the core consumer API.
export type { MenuItemProps } from "../../../index";
// @ts-expect-error PopoverAnchorProps was removed from the core consumer API.
export type { PopoverAnchorProps } from "../../../index";
// @ts-expect-error PopoverArrowProps was removed from the core consumer API.
export type { PopoverArrowProps } from "../../../index";
// @ts-expect-error PopoverCloseProps was removed from the core consumer API.
export type { PopoverCloseProps } from "../../../index";

// @ts-expect-error ReasoningSlider was removed from the chat consumer API.
export type { ReasoningSlider } from "../../../chat";
// @ts-expect-error useChatPresentation was removed from the chat consumer API.
export type { useChatPresentation } from "../../../chat";
// @ts-expect-error CodeLanguageIcon was removed from the chat consumer API.
export type { CodeLanguageIcon } from "../../../chat";
// @ts-expect-error FileDeletion was removed from the chat consumer API.
export type { FileDeletion } from "../../../chat";
// @ts-expect-error IrcMessages was removed from the chat consumer API.
export type { IrcMessages } from "../../../chat";
// @ts-expect-error ReasoningSliderProps was removed from the chat consumer API.
export type { ReasoningSliderProps } from "../../../chat";
// @ts-expect-error FileDeletionProps was removed from the chat consumer API.
export type { FileDeletionProps } from "../../../chat";
// @ts-expect-error IrcMessage was removed from the chat consumer API.
export type { IrcMessage } from "../../../chat";
// @ts-expect-error IrcMessagesProps was removed from the chat consumer API.
export type { IrcMessagesProps } from "../../../chat";

// @ts-expect-error SERIES_COLOR_TOKENS was removed from the charts consumer API.
export type { SERIES_COLOR_TOKENS } from "../../../charts";

export const supportedButtonSizes = ["small", "default"] satisfies ButtonSize[];
export const supportedButtonPropSizes = ["small", "default"] satisfies NonNullable<ButtonProps["size"]>[];
export const smallButton = <Button size="small" />;
export const defaultButton = <Button size="default" />;

// @ts-expect-error ButtonSize only accepts supported text sizes, not icon.
export const removedIconSize = "icon" satisfies ButtonSize;
// @ts-expect-error ButtonProps only accepts supported text sizes, not icon.
export const removedIconPropSize = "icon" satisfies NonNullable<ButtonProps["size"]>;
// @ts-expect-error The callable Button only accepts supported text sizes, not icon.
export const removedIconButton = <Button size="icon" />;

export const typescriptLanguage = "typescript" satisfies CodeLanguage;
export const inferredLanguage: CodeLanguage | undefined = languageForPath("src/task.ts");
