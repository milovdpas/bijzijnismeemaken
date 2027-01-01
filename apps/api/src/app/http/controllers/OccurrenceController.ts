import { DateTime } from 'luxon';
import type { GroupOccurrenceDto, OccurrenceDto } from '@bzim/types';

import type { Handler } from '../interfaces/IHttp';
import { paramsOf, queryOf } from '../middleware/ValidateRequest';
import type { BodyOf } from '../middleware/ValidateRequest';
import { OccurrenceService } from '../../domain/services/OccurrenceService';
import {
    sendCalendar,
    sendConflict,
    sendNoContent,
    sendNotFound,
    sendSuccess,
    sendValidationFailed,
} from '../utils/ApiResponses';
import { icsFor } from '../../domain/utils/CalendarLinks';
import { verifyOccurrenceToken } from '../../infrastructure/utils/SignedLink';
import { groupIdParamSchema, rangeQuerySchema } from '../validators/commonSchemas';
import {
    icsQuerySchema,
    occurrenceIdParamSchema,
    occurrenceParamSchema,
    planOccurrenceSchema,
    updateOccurrenceSchema,
} from '../validators/occurrenceSchemas';

/**
 * Planning an activity onto dates. The group-scoped handlers run behind
 * `requireGroupRole(MEMBER)`, `includeActivity` and `requireActivityManager`,
 * so they start from an activity the caller may plan; the ICS download is
 * public, guarded by its signed token, because a calendar app fetching it
 * has no session.
 */
export default class OccurrenceController {
    plan: Handler<BodyOf<typeof planOccurrenceSchema>> = async (req, res) => {
        const { date, daypart, startTime, notes, participantIds, status } = req.body;
        const result = await OccurrenceService.plan(req.group, req.activity, req.user, {
            date,
            daypart,
            startTime,
            notes,
            participantIds,
            status,
        });
        if (!result.ok) {
            switch (result.problem) {
                case 'PARTICIPANT_NOT_MEMBER':
                    sendValidationFailed(res, 'Every participant must be a member', {
                        problem: result.problem,
                    });
                    return;
                case 'DONE_IN_FUTURE':
                    sendValidationFailed(res, 'A done activity cannot be dated after today', {
                        problem: result.problem,
                    });
                    return;
                case 'ALREADY_OPEN':
                    sendConflict(res, 'This activity is already planned', undefined, {
                        problem: result.problem,
                    });
                    return;
                case 'ALREADY_DONE':
                    sendConflict(res, 'This activity is already done', undefined, {
                        problem: result.problem,
                    });
                    return;
            }
        }
        sendSuccess<OccurrenceDto>(res, result.occurrence.toDto(), 201);
    };

    update: Handler<BodyOf<typeof updateOccurrenceSchema>> = async (req, res) => {
        const { occurrenceId } = paramsOf(req, occurrenceParamSchema);
        const occurrence = await OccurrenceService.findForActivity(req.activity, occurrenceId);
        if (occurrence === null) {
            sendNotFound(res, 'Occurrence');
            return;
        }
        const { date, daypart, startTime, notes, participantIds, status } = req.body;
        const result = await OccurrenceService.update(
            req.group,
            req.activity,
            occurrence,
            req.user,
            {
                date,
                daypart,
                startTime,
                notes,
                participantIds,
                status,
            },
        );
        if (!result.ok) {
            switch (result.problem) {
                case 'PARTICIPANT_NOT_MEMBER':
                    sendValidationFailed(res, 'Every participant must be a member', {
                        problem: result.problem,
                    });
                    return;
                case 'ALREADY_OPEN':
                    sendConflict(res, 'This activity is already planned', undefined, {
                        problem: result.problem,
                    });
                    return;
            }
        }
        sendSuccess<OccurrenceDto>(res, result.occurrence.toDto());
    };

    delete: Handler = async (req, res) => {
        const { occurrenceId } = paramsOf(req, occurrenceParamSchema);
        const occurrence = await OccurrenceService.findForActivity(req.activity, occurrenceId);
        if (occurrence === null) {
            sendNotFound(res, 'Occurrence');
            return;
        }
        await OccurrenceService.delete(req.group, req.activity, occurrence);
        sendNoContent(res);
    };

    /** The group's agenda for a date range. */
    listForGroup: Handler = async (req, res) => {
        paramsOf(req, groupIdParamSchema);
        const { from, to } = queryOf(req, rangeQuerySchema);
        sendSuccess<GroupOccurrenceDto[]>(
            res,
            await OccurrenceService.listForGroup(req.group, from, to),
        );
    };

    /** The calendar file behind the email button. A bad token is a 404, like an unknown id. */
    ics: Handler = async (req, res) => {
        const { occurrenceId } = paramsOf(req, occurrenceIdParamSchema);
        const { token } = queryOf(req, icsQuerySchema);
        const occurrence = await OccurrenceService.findWithActivity(occurrenceId);
        if (occurrence === null || !verifyOccurrenceToken(occurrenceId, token)) {
            sendNotFound(res, 'Occurrence');
            return;
        }
        const event = OccurrenceService.calendarEvent(occurrence.activity, occurrence);
        sendCalendar(
            res,
            `${occurrence.date}-${occurrence.activity.id}.ics`,
            icsFor(event, DateTime.utc()),
        );
    };
}
