import { CompactPanel } from '../EditorialPrimitives.tsx';
import { BoardEmptyState } from '../components/BoardEmptyState.tsx';
import { BoardVerdict } from '../components/BoardVerdict.tsx';
import { TeachingRuleBoardCard } from '../components/TeachingRuleBoardCard.tsx';
import type {
  TeachingRuleCardViewModel,
  TeachingRulesBoardViewModel,
} from '../viewModels/editorialWorkflowViewModel.ts';
import type {
  WorkspaceActionAccess,
  WorkspaceActionRequestHandler,
} from '../actions/workspaceActionTypes.ts';
import type { DiagnosisTeachingRuleWritePayload } from '../../../../api/admin.types.ts';

export function TeachingRulesBoard({
  board,
  actionAccess,
  pendingAction,
  onRunAction,
  onUpdateRule,
}: {
  board: TeachingRulesBoardViewModel;
  actionAccess: WorkspaceActionAccess;
  pendingAction: string | null;
  onRunAction: WorkspaceActionRequestHandler;
  onUpdateRule?: (
    ruleId: string,
    payload: DiagnosisTeachingRuleWritePayload,
  ) => Promise<boolean>;
}) {
  return (
    <div className="space-y-4">
      <BoardVerdict
        eyebrow={board.label}
        question={board.question}
        verdict={board.verdict}
        detail={`${board.authoritativeCount} authoritative, ${board.candidateCount + board.needsReviewCount} candidate/review, ${board.weakRules.length} weak teaching point(s).`}
        tone={board.tone}
      />

      <RuleSection
        title="Authoritative teaching points"
        rules={board.activeRules}
        actionAccess={actionAccess}
        pendingAction={pendingAction}
        onRunAction={onRunAction}
        onUpdateRule={onUpdateRule}
      />
      <RuleSection
        title="Candidate rules under review"
        rules={board.candidateRules}
        reviewEnabled
        actionAccess={actionAccess}
        pendingAction={pendingAction}
        onRunAction={onRunAction}
        onUpdateRule={onUpdateRule}
      />
      <RuleSection
        title="Weak or unsupported discrimination"
        rules={board.weakRules}
        actionAccess={actionAccess}
        pendingAction={pendingAction}
        onRunAction={onRunAction}
        onUpdateRule={onUpdateRule}
      />

      {!board.itemCount ? (
        <BoardEmptyState
          title="No teaching rules projected"
          detail="Teaching rules will appear once generation or editorial review has started."
        />
      ) : null}
    </div>
  );
}

function RuleSection({
  title,
  rules,
  actionAccess,
  pendingAction,
  onRunAction,
  onUpdateRule,
  reviewEnabled = false,
}: {
  title: string;
  rules: TeachingRuleCardViewModel[];
  actionAccess: WorkspaceActionAccess;
  pendingAction: string | null;
  onRunAction: WorkspaceActionRequestHandler;
  onUpdateRule?: (
    ruleId: string,
    payload: DiagnosisTeachingRuleWritePayload,
  ) => Promise<boolean>;
  reviewEnabled?: boolean;
}) {
  if (!rules.length) return null;

  return (
    <CompactPanel title={title}>
      <div className="space-y-3">
        {rules.map((rule) => (
          <TeachingRuleBoardCard
            key={rule.id}
            rule={rule}
            actionAccess={actionAccess}
            pendingAction={pendingAction}
            onRunAction={onRunAction}
            onUpdateRule={onUpdateRule}
            reviewEnabled={reviewEnabled}
          />
        ))}
      </div>
    </CompactPanel>
  );
}
