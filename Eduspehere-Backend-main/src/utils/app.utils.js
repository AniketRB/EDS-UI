import { format, formatDistance } from 'date-fns';

const coursesMap = new Map();
const branchesMap = new Map();
const semestersMap = new Map();

export const roomUsersMap = new Map();

/**
 * This function formats the date to a string in the format "dd MMM yyyy"
 * Ex: 07 Feb 2025
 *
 * @param {Date} date
 * @returns {String}
 */
export const getFormattedDate = (date) => {
  return format(date, 'dd MMM yyyy');
};

/**
 * This function formats the date to a string in the format "dd MMM yyyy, hh:mm a"
 * Ex: 07 Feb 2025, 01:26 PM
 *
 * @param {Date} date
 * @returns {String}
 */
export const getFormattedDateTime = (date) => {
  return format(date, 'dd MMM yyyy, hh:mm a');
};

/**
 * This function formats the date to a string in the format "dd MMM yyyy, hh:mm:ss a"
 * Ex: 07 Feb 2025, 01:26:30 PM
 *
 * @param {Date} date
 * @returns {String}
 */
export const getFormattedDateTimeWithSeconds = (date) => {
  return format(date, 'dd MMM yyyy, hh:mm:ss a');
};

/**
 * This function returns the time difference between the current time and the given time
 * Ex: 2 hours ago
 *
 * @param {Date} date
 * @returns {String}
 */
export const getTimedifference = (date) => {
  return formatDistance(date, new Date(), { addSuffix: true });
};

/**
 * This function formats the tokens to a string in the format "subscription_token"
 * Ex: ["token1", "token2"]
 *
 * @param {Array} tokens
 * @returns {Array}
 */
export const formatTokens = (tokens) => {
  return tokens
    ?.filter((token) => token.subscription_token)
    ?.map((token) => token.subscription_token);
};

export const stripHtml = (html) => {
  return html?.replace(/<\/?[^>]+(>|$)/g, '')?.slice(0, 250); // remove all tags
};

/**
 * This function formats the audience to a string in the format "courseId, branchId, semesterId"
 * Ex: ["courseId", "branchId", "semesterId"]
 *
 * @param {Array} audience
 * @returns {Array}
 */
export const formatAudience = (audience = []) => {
  if (audience.length === 0)
    return {
      courseId: null,
      branchId: null,
      semesterId: null,
    };

  const course = audience[0].course_id;
  const branch = audience[0].branch_id;
  const semester = audience[0].semester_id;

  return {
    courseId: course,
    branchId: branch,
    semesterId: semester,
  };
};

export { coursesMap, branchesMap, semestersMap };
