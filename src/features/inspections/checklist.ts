import rawCatalog from '../../../server/src/checklist-templates.json';

export type ChecklistAnswer = string | string[] | number;
export type Checklist = {
  templateId: string;
  version: string;
  answers: Record<string, ChecklistAnswer>;
};

export type ChecklistSection = {
  id: string;
  title: string;
  components?: string[];
  issues?: string[];
  coveragePercent?: boolean;
  runOnRatio?: boolean;
  runOnSurfaces?: string[];
  verifications?: { id: string; label: string; detail: string }[];
};

export type ChecklistTemplate = {
  id: string;
  title: string;
  pages: string;
  sections: ChecklistSection[];
};

export const checklistCatalog = rawCatalog as {
  version: string;
  source: string;
  templates: ChecklistTemplate[];
};

export function newChecklist(templateId: string): Checklist {
  return { templateId, version: checklistCatalog.version, answers: {} };
}
