import { PracticeChallenge, SupportedLanguage } from '../types';

export const LANGUAGE_META: Record<
  SupportedLanguage,
  { label: string; monacoId: string; extension: string }
> = {
  python: { label: 'Python', monacoId: 'python', extension: 'py' },
  java: { label: 'Java', monacoId: 'java', extension: 'java' },
  c: { label: 'C', monacoId: 'c', extension: 'c' },
  cpp: { label: 'C++', monacoId: 'cpp', extension: 'cpp' },
  javascript: { label: 'JavaScript', monacoId: 'javascript', extension: 'js' },
};

export const SAMPLE_REVIEW_SNIPPETS: Record<
  SupportedLanguage,
  { title: string; code: string; sampleInput: string; expectedOutput: string }
> = {
  python: {
    title: 'Find Maximum Value in List',
    sampleInput: 'nums = [-12, -4, -19, -2]',
    expectedOutput: '-2',
    code: `def find_max(nums):
    # Intended to return the largest integer in a non-empty list
    max_val = 0
    for i in range(1, len(nums)):
        if nums[i] > max_val:
            max_val = nums[i]
    return max_val

print(find_max([-12, -4, -19, -2]))`,
  },
  javascript: {
    title: 'Binary Search Target Index',
    sampleInput: 'arr = [2, 5, 8, 12, 16], target = 16',
    expectedOutput: '4',
    code: `function binarySearch(arr, target) {
  let left = 0;
  let right = arr.length;

  while (left < right) {
    const mid = Math.floor((left + right) / 2);
    if (arr[mid] === target) {
      return mid;
    } else if (arr[mid] < target) {
      left = mid;
    } else {
      right = mid - 1;
    }
  }
  return -1;
}

console.log(binarySearch([2, 5, 8, 12, 16], 16));`,
  },
  java: {
    title: 'Count Vowels in String',
    sampleInput: 'word = "Education"',
    expectedOutput: '5',
    code: `public class VowelCounter {
    public static int countVowels(String word) {
        int count = 0;
        for (int i = 0; i <= word.length(); i++) {
            char ch = word.charAt(i);
            if (ch == 'a' || ch == 'e' || ch == 'i' || ch == 'o' || ch == 'u') {
                count++;
            }
        }
        return count;
    }

    public static void main(String[] args) {
        System.out.println(countVowels("Education"));
    }
}`,
  },
  c: {
    title: 'Reverse Array In-Place',
    sampleInput: 'arr = {10, 20, 30, 40}',
    expectedOutput: '40 30 20 10',
    code: `#include <stdio.h>

void reverseArray(int arr[], int n) {
    for (int i = 0; i < n; i++) {
        int temp = arr[i];
        arr[i] = arr[n - 1 - i];
        arr[n - 1 - i] = temp;
    }
}

int main() {
    int arr[] = {10, 20, 30, 40};
    reverseArray(arr, 4);
    for (int i = 0; i < 4; i++) {
        printf("%d ", arr[i]);
    }
    return 0;
}`,
  },
  cpp: {
    title: 'Two Sum Pair Check',
    sampleInput: 'nums = {3, 2, 4}, target = 6',
    expectedOutput: 'true',
    code: `#include <iostream>
#include <vector>
using namespace std;

bool hasPairWithSum(vector<int>& nums, int target) {
    for (int i = 0; i < nums.size(); i++) {
        for (int j = 0; j < nums.size(); j++) {
            if (nums[i] + nums[j] == target) {
                return true;
            }
        }
    }
    return false;
}

int main() {
    vector<int> nums = {3, 2, 4};
    cout << (hasPairWithSum(nums, 6) ? "true" : "false") << endl;
    return 0;
}`,
  },
};

export const STARTER_PRACTICE_CHALLENGES: PracticeChallenge[] = [
  {
    id: 'py-beg-debug-1',
    title: 'Average of Positive Numbers',
    language: 'python',
    difficulty: 'beginner',
    mode: 'debugging',
    concept: 'Loop Conditions & Zero Division',
    prompt:
      'This function should return the average of positive numbers in a list, or 0 if there are no positive numbers. Find the logical and edge-case bugs and fix them.',
    starterCode: `def average_positive(nums):
    total = 0
    for n in nums:
        if n > 0:
            total += n
    return total / len(nums)`,
    sampleInput: '[-3, 4, 6, -1]',
    expectedOutput: '5.0 (and 0 if list has no positives)',
  },
  {
    id: 'py-beg-out-1',
    title: 'Trace the Nested Loop Counter',
    language: 'python',
    difficulty: 'beginner',
    mode: 'output_prediction',
    concept: 'Nested Loops',
    prompt:
      'Read the Python snippet below without running it. What exact output does it print, and how many times does the inner loop execute in total?',
    starterCode: `total = 0
for i in range(1, 4):
    for j in range(i):
        total += 1
print(total)`,
    sampleInput: '(no input)',
    expectedOutput: 'Exact printed value and trace explanation',
  },
  {
    id: 'js-int-debug-1',
    title: 'Remove Duplicates Preserving Order',
    language: 'javascript',
    difficulty: 'intermediate',
    mode: 'debugging',
    concept: 'Array Mutation During Iteration',
    prompt:
      'The function below attempts to remove consecutive duplicate elements from an array in place, but it skips elements when splicing. Diagnose why and fix the logic.',
    starterCode: `function removeConsecutiveDuplicates(arr) {
  for (let i = 0; i < arr.length - 1; i++) {
    if (arr[i] === arr[i + 1]) {
      arr.splice(i, 1);
    }
  }
  return arr;
}`,
    sampleInput: '[1, 1, 1, 2, 2, 3]',
    expectedOutput: '[1, 2, 3]',
  },
  {
    id: 'java-beg-code-1',
    title: 'Palindrome Word Checker',
    language: 'java',
    difficulty: 'beginner',
    mode: 'coding',
    concept: 'Two-Pointer String Traversal',
    prompt:
      'Write a Java method isPalindrome(String text) that returns true if text reads the same forwards and backwards (ignoring case), without creating unnecessary reversed copies if possible.',
    starterCode: `public class Solution {
    public static boolean isPalindrome(String text) {
        // Write your two-pointer logic here
        return false;
    }
}`,
    sampleInput: '"Racecar"',
    expectedOutput: 'true',
  },
  {
    id: 'c-int-out-1',
    title: 'Pointer Arithmetic Trace',
    language: 'c',
    difficulty: 'intermediate',
    mode: 'output_prediction',
    concept: 'C Pointers & Array Indexing',
    prompt:
      'Predict the exact printed output of this C program and explain which memory element each pointer dereference reads.',
    starterCode: `#include <stdio.h>
int main() {
    int vals[] = {5, 10, 15, 20};
    int *p = vals + 1;
    printf("%d %d\\n", *p, *(p + 2));
    return 0;
}`,
    sampleInput: '(no input)',
    expectedOutput: 'Two integers printed on one line',
  },
  {
    id: 'cpp-adv-logic-1',
    title: 'Cycle Detection in Linked List Logic',
    language: 'cpp',
    difficulty: 'advanced',
    mode: 'logic',
    concept: 'Floyd Fast & Slow Pointers',
    prompt:
      'A student wrote a cycle check using `while (fast != nullptr)` and inside moved `fast = fast->next->next;`. Explain why this crashes on certain inputs, what condition fixes it, and why Floyd’s algorithm runs in O(1) space.',
    starterCode: `bool hasCycle(ListNode* head) {
    ListNode* slow = head;
    ListNode* fast = head;
    while (fast != nullptr) {
        slow = slow->next;
        fast = fast->next->next;
        if (slow == fast) return true;
    }
    return false;
}`,
    sampleInput: 'Single node or 3-node acyclic list',
    expectedOutput: 'Safe cycle detection without null dereference',
  },
  {
    id: 'js-adv-code-1',
    title: 'Debounce Function Implementation',
    language: 'javascript',
    difficulty: 'advanced',
    mode: 'coding',
    concept: 'Closures & Timers',
    prompt:
      'Implement debounce(fn, delayMs) so repeated rapid calls reset the timer and only execute fn once after delayMs milliseconds of inactivity.',
    starterCode: `function debounce(fn, delayMs) {
  // Use a closure timer variable
}`,
    sampleInput: 'debounce(search, 300)',
    expectedOutput: 'Executes fn once 300ms after the last invocation',
  },
];
