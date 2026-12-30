import type { BlockManifest } from '../../manifest';
import { studioAuthorOriginalUrl } from '../../shared/author-asset-urls';
import { imageBlockDefinition } from './index';

export const manifest: BlockManifest = {
  type: imageBlockDefinition.type,
  label: imageBlockDefinition.label,
  description: imageBlockDefinition.description,
  createContentPlaceholder: ({ id }) => ({
    id,
    type: 'IMAGE',
    data: {
      alt: '이미지',
      webAlt: '이미지',
      mobileAlt: '이미지',
      webCaption: '',
      mobileCaption: '',
      src: '',
      webSrc: '',
      mobileSrc: '',
      webAssetId: null,
      mobileAssetId: null,
      webStorageUuid: null,
      mobileStorageUuid: null,
    },
  }),
  diffSignature: (block) => block,
  parseContentBlock: ({ id, data }) => ({ id, type: 'IMAGE', data }),
  views: {
    loadServer: async () => {
      const mod = await import('./View');
      return mod.ImageServerView;
    },
    loadClient: async () => {
      const mod = await import('./View');
      return mod.ImageServerView;
    },
  },
  studio: {
    defaultData: imageBlockDefinition.defaultData,
    parseData: imageBlockDefinition.parseData,
    summarize: imageBlockDefinition.summarize as any,
    editorModalSize: imageBlockDefinition.editorModalSize,
    validateData: imageBlockDefinition.validateData as any,
    loadView: imageBlockDefinition.loadView,
    loadEditor: imageBlockDefinition.loadEditor,
    duplicate: ({ block, createId }) => ({
      id: createId(),
      type: 'IMAGE',
      data: structuredClone(block.data),
    }),
    toContentBlockForPreview: ({ block }) => ({
      id: block.id,
      type: 'IMAGE',
      data: {
        webAlt: block.data.webAlt,
        mobileAlt: block.data.mobileAlt,
        alt: block.data.webAlt,
        webCaption:
          block.data.webCaption.trim().length > 0
            ? block.data.webCaption.trim()
            : undefined,
        mobileCaption:
          block.data.mobileCaption.trim().length > 0
            ? block.data.mobileCaption.trim()
            : undefined,
        webAssetId: block.data.webAssetId,
        mobileAssetId: block.data.mobileAssetId,
        webStorageUuid: block.data.webStorageUuid,
        mobileStorageUuid: block.data.mobileStorageUuid,
        webSrc:
          block.data.webAssetId == null
            ? undefined
            : studioAuthorOriginalUrl(block.data.webAssetId),
        mobileSrc:
          block.data.mobileAssetId == null
            ? undefined
            : studioAuthorOriginalUrl(block.data.mobileAssetId),
        webPublishResource: block.data.webPublishResource ?? undefined,
        mobilePublishResource: block.data.mobilePublishResource ?? undefined,
      },
    }),
    placeholderData: imageBlockDefinition.defaultData,
  },
};
