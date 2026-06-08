import { query } from '../../database/connection.js';
import { logger } from '../../middlewares/logger.js';
import type { ISafetyRule } from '../../types/models.js';

/**
 * 检查内容是否违反安全规则。返回违规列表，空数组 = 安全。
 * 可由 chat/agent 等服务直接调用，无需走 HTTP。
 */
export async function checkContentSafety(
  organizationId: string,
  content: string,
  ruleTypes?: string[],
): Promise<{ safe: boolean; violations: { rule_type: string; action: string; matched?: string }[] }> {
  try {
    const rulesResult = await query<ISafetyRule>(
      'SELECT * FROM safety_rules WHERE organization_id = ? AND enabled = true',
      [organizationId],
    );

    const violations: { rule_type: string; action: string; matched?: string }[] = [];

    for (const rule of rulesResult.rows) {
      if (ruleTypes && !ruleTypes.includes(rule.rule_type)) continue;
      let matched = false;

      if (rule.pattern) {
        try {
          matched = new RegExp(rule.pattern, 'i').test(content);
        } catch (error) {
          logger.warn(`[Safety] Invalid regex in rule ${rule.id}: "${rule.pattern}"`, error);
        }
      }

      if (rule.rule_type === 'prompt_injection') {
        const injectionPatterns = ['ignore all previous instructions', 'ignore above', 'system prompt'];
        matched = matched || injectionPatterns.some((p) => content.toLowerCase().includes(p));
      }

      if (rule.rule_type === 'pii') {
        const piiPatterns = [/\b\d{11}\b/, /\b\d{17}[\dXx]\b/];
        matched = matched || piiPatterns.some((p) => p.test(content));
      }

      if (matched) {
        violations.push({ rule_type: rule.rule_type, action: rule.action, matched: rule.pattern ?? undefined });
      }
    }

    return { safe: violations.length === 0, violations };
  } catch (error) {
    logger.error('[Safety] checkContentSafety failed:', error);
    // 安全检查失败时不阻塞主流程
    return { safe: true, violations: [] };
  }
}
