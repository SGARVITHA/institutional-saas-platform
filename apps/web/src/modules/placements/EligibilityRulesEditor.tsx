import { Checkbox } from '../../shared/components/Checkbox';
import { FormField } from '../../shared/components/FormField';
import { TextInput } from '../../shared/components/TextInput';
import type { AcademicCatalog, EligibilityRules } from './placementsApi';

export interface EligibilityRulesEditorProps {
  value: EligibilityRules;
  onChange: (next: EligibilityRules) => void;
  catalog: AcademicCatalog;
  disabled?: boolean;
}

export function EligibilityRulesEditor({
  value,
  onChange,
  catalog,
  disabled = false,
}: EligibilityRulesEditorProps) {
  function toggleStringItem(
    key: 'allowedDepartments' | 'allowedPrograms' | 'allowedBatches',
    item: string
  ) {
    const current = value[key];
    const next = current.includes(item)
      ? current.filter((v) => v !== item)
      : [...current, item];
    onChange({ ...value, [key]: next });
  }

  function toggleYear(year: number) {
    const current = value.graduationYears;
    const next = current.includes(year)
      ? current.filter((y) => y !== year)
      : [...current, year];
    onChange({ ...value, graduationYears: next });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField
          id="elig-min-cgpa"
          label="Minimum CGPA (0 – 10)"
          helperText="Students below this CGPA will be marked ineligible."
        >
          <TextInput
            id="elig-min-cgpa"
            type="number"
            min={0}
            max={10}
            step={0.1}
            disabled={disabled}
            value={value.minCgpa}
            onChange={(e) =>
              onChange({ ...value, minCgpa: Math.min(10, Math.max(0, Number(e.target.value) || 0)) })
            }
          />
        </FormField>

        <FormField
          id="elig-max-backlogs"
          label="Maximum Active Backlogs"
          helperText="Set to 0 to require zero active arrears."
        >
          <TextInput
            id="elig-max-backlogs"
            type="number"
            min={0}
            max={50}
            step={1}
            disabled={disabled}
            value={value.maxBacklogs}
            onChange={(e) =>
              onChange({
                ...value,
                maxBacklogs: Math.max(0, Math.floor(Number(e.target.value) || 0)),
              })
            }
          />
        </FormField>
      </div>

      <div className="space-y-2">
        <p className="text-[13px] font-medium text-text">
          Eligible Departments{' '}
          <span className="text-text-2 font-normal">(leave unchecked for all departments)</span>
        </p>
        <div className="flex flex-wrap gap-3">
          {catalog.departments.map((dept) => (
            <Checkbox
              key={dept}
              disabled={disabled}
              label={dept}
              checked={value.allowedDepartments.includes(dept)}
              onChange={() => toggleStringItem('allowedDepartments', dept)}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <p className="text-[13px] font-medium text-text">
            Programs <span className="text-text-2 font-normal">(optional filter)</span>
          </p>
          <div className="flex flex-wrap gap-3">
            {catalog.programs.map((prog) => (
              <Checkbox
                key={prog}
                disabled={disabled}
                label={prog}
                checked={value.allowedPrograms.includes(prog)}
                onChange={() => toggleStringItem('allowedPrograms', prog)}
              />
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[13px] font-medium text-text">
            Graduation Years <span className="text-text-2 font-normal">(optional filter)</span>
          </p>
          <div className="flex flex-wrap gap-3">
            {catalog.graduationYears.map((yr) => (
              <Checkbox
                key={yr}
                disabled={disabled}
                label={String(yr)}
                checked={value.graduationYears.includes(yr)}
                onChange={() => toggleYear(yr)}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-[13px] font-medium text-text">
          Batches <span className="text-text-2 font-normal">(optional filter)</span>
        </p>
        <div className="flex flex-wrap gap-3">
          {catalog.batches.map((batch) => (
            <Checkbox
              key={batch}
              disabled={disabled}
              label={batch}
              checked={value.allowedBatches.includes(batch)}
              onChange={() => toggleStringItem('allowedBatches', batch)}
            />
          ))}
        </div>
      </div>

      <FormField id="elig-notes" label="Additional Eligibility Notes">
        <TextInput
          id="elig-notes"
          disabled={disabled}
          value={value.additionalNotes ?? ''}
          onChange={(e) => onChange({ ...value, additionalNotes: e.target.value || null })}
          placeholder="e.g., No history of academic disciplinary action"
        />
      </FormField>
    </div>
  );
}
