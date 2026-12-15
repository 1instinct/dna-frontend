import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";

import {
  clearDraft,
  loadDraft,
  saveDraft
} from "../../components/Reviews/ReviewComposer/draft";
import {
  currentAnswers,
  legacyReviewDraftKey,
  parseQuestionHash,
  parseReviewHash,
  restoreReviewCounts,
  reviewAnchorId,
  reviewDraftKey,
  reviewDraftOwner,
  reviewVoterKey,
  reviewVotesStorageKey,
  withReviewVote
} from "../reviews";

/* Drafts ---------------------------------------------------------------- */

const memoryStorage = () => {
  const data: Record<string, string> = {};
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = String(v);
    },
    removeItem: (k: string) => {
      delete data[k];
    }
  };
};

const g = globalThis as { window?: unknown };
let storage: ReturnType<typeof memoryStorage>;

describe("review drafts", () => {
  beforeEach(() => {
    storage = memoryStorage();
    g.window = { localStorage: storage };
  });
  afterEach(() => {
    delete g.window;
  });

  const text = { title: "Soft", body: "Really soft.", displayName: "Jo K." };

  test("the owner is the email link (hashed token) or else the account", () => {
    const token = "secret-review-token-123";
    const byToken = reviewDraftOwner({ userId: "7", reviewToken: token });
    assert.match(byToken as string, /^t[0-9a-f]{16}$/);
    assert.ok(!(byToken as string).includes(token), "never the token itself");
    assert.notEqual(
      byToken,
      reviewDraftOwner({ reviewToken: "another-token" }),
      "each link has its own drafts"
    );
    assert.equal(reviewDraftOwner({ userId: "7" }), "u7");
    assert.equal(reviewDraftOwner({ userId: null }), null);
    assert.equal(reviewDraftOwner({}), null);
  });

  test("a draft is only restored for the owner who wrote it", () => {
    saveDraft("u1", "wrap-top", null, text);
    assert.deepEqual(loadDraft("u1", "wrap-top", null), text);
    assert.equal(loadDraft("u2", "wrap-top", null), null);
    assert.equal(loadDraft("tabc", "wrap-top", null), null);
    assert.ok(storage.data[reviewDraftKey("u1", "wrap-top")]);
  });

  test("the store review draft is scoped the same way", () => {
    saveDraft("tlinkA", "store", null, text);
    assert.equal(loadDraft("tlinkB", "store", null), null);
    assert.deepEqual(loadDraft("tlinkA", "store", null), text);
    clearDraft("tlinkA", "store");
    assert.equal(loadDraft("tlinkA", "store", null), null);
  });

  test("no owner, no draft", () => {
    saveDraft(null, "wrap-top", null, text);
    assert.deepEqual(storage.data, {});
    assert.equal(loadDraft(null, "wrap-top", null), null);
  });

  test("unscoped drafts from before are dropped, never restored", () => {
    storage.data[legacyReviewDraftKey("wrap-top")] = JSON.stringify({
      ...text,
      reviewId: null,
      savedAt: Date.now()
    });
    assert.equal(loadDraft("u1", "wrap-top", null), null);
    assert.equal(storage.data[legacyReviewDraftKey("wrap-top")], undefined);
  });

  test("an edit draft only restores for the same review", () => {
    saveDraft("u1", "wrap-top", 42, text);
    assert.equal(loadDraft("u1", "wrap-top", null), null);
    assert.deepEqual(loadDraft("u1", "wrap-top", 42), text);
  });
});

/* Answers --------------------------------------------------------------- */

describe("currentAnswers", () => {
  test("keeps only answers to questions the form still asks", () => {
    assert.deepEqual(
      currentAnswers({ fit: 2, length: 4, retired: 5 }, [
        { key: "fit" },
        { key: "length" }
      ]),
      { fit: 2, length: 4 }
    );
    assert.deepEqual(currentAnswers({ fit: 2 }, []), {});
    assert.deepEqual(currentAnswers(null, [{ key: "fit" }]), {});
    assert.deepEqual(currentAnswers(undefined, [{ key: "fit" }]), {});
  });
});

/* Deep links ------------------------------------------------------------ */

describe("review and question hashes", () => {
  test("parses #review-<id> and builds the card anchor", () => {
    assert.equal(parseReviewHash("#review-77"), 77);
    assert.equal(parseReviewHash("review-77"), 77);
    assert.equal(parseReviewHash("#reviews"), null);
    assert.equal(parseReviewHash("#review-abc"), null);
    assert.equal(parseReviewHash("#question-9"), null);
    assert.equal(parseReviewHash(""), null);
    assert.equal(reviewAnchorId(77), "review-77");
    assert.equal(parseQuestionHash("#review-77"), null);
  });
});

/* Votes ----------------------------------------------------------------- */

describe("helpful votes", () => {
  test("are remembered per account or anonymous visitor", () => {
    assert.equal(reviewVoterKey("12"), "user:12");
    assert.equal(reviewVoterKey(null), "visitor");
    assert.equal(reviewVoterKey(undefined), "visitor");
    assert.notEqual(
      reviewVotesStorageKey(reviewVoterKey("12")),
      reviewVotesStorageKey(reviewVoterKey("13"))
    );
    assert.notEqual(
      reviewVotesStorageKey(reviewVoterKey("12")),
      reviewVotesStorageKey(reviewVoterKey(null))
    );
  });

  test("withReviewVote sets or removes one entry", () => {
    const votes = { "1": true, "2": false };
    assert.deepEqual(withReviewVote(votes, 3, true), {
      "1": true,
      "2": false,
      "3": true
    });
    assert.deepEqual(withReviewVote(votes, 2, undefined), { "1": true });
    assert.deepEqual(withReviewVote(votes, "1", null), { "2": false });
    assert.deepEqual(votes, { "1": true, "2": false }, "not mutated");
  });

  const review = (id: number, helpful: number, unhelpful = 0) => ({
    id,
    helpful_count: helpful,
    unhelpful_count: unhelpful,
    title: `Review ${id}`
  });

  test("a failed vote rolls back only its own review", () => {
    // Snapshot taken when vote A (review 1) started.
    const snapshotA = {
      pageParams: [1],
      pages: [{ data: [review(1, 5), review(2, 3)] }, { data: [review(3, 0)] }]
    };
    // A's optimistic +1, then B (review 2) succeeded with server counts.
    const current = {
      pageParams: [1],
      pages: [
        { data: [review(1, 6), review(2, 4, 1)] },
        { data: [review(3, 0)] }
      ]
    };
    const rolledBack = restoreReviewCounts(current, snapshotA, 1);
    assert.deepEqual(rolledBack.pages[0].data, [review(1, 5), review(2, 4, 1)]);
    assert.deepEqual(rolledBack.pages[1].data, [review(3, 0)]);
    assert.deepEqual(rolledBack.pageParams, [1]);

    // And the vote map: only A's entry goes back to what it was.
    const votes = { "1": true, "2": true };
    assert.deepEqual(withReviewVote(votes, 1, undefined), { "2": true });
  });

  test("restoreReviewCounts leaves lists without the review alone", () => {
    const current = { pages: [{ data: [review(2, 4)] }] };
    assert.equal(
      restoreReviewCounts(current, { pages: [{ data: [review(2, 1)] }] }, 1),
      current
    );
    assert.equal(restoreReviewCounts(undefined, current, 2), undefined);
    assert.equal(restoreReviewCounts(current, undefined, 2), current);
  });
});
