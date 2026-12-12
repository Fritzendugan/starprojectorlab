"""No room in the middle · run with Python 3.8+ (standard library, no inputs).
Finite checks, NOT a substitute for the proof. Coordinates are exact integers here.
"""
from collections import Counter
from itertools import combinations
from math import comb


def bag(r):
    return tuple(sorted(y-x for x, y in combinations(r, 2)))


def ends(r):
    return tuple(sorted((r[1]-r[0], r[-1]-r[-2])))


def mirror(r):
    return tuple(r[-1]-x for x in reversed(r))


def verify_pair(a, b, expect_same_ends):
    for r in (a, b):
        assert r[0] == 0 and tuple(sorted(set(r))) == r
    assert a != b and a != mirror(b) and bag(a) == bag(b)
    assert (ends(a) == ends(b)) == expect_same_ends


six = ((0, 1, 2, 6, 8, 11), (0, 1, 6, 7, 9, 11))
bloom = ((0, 1, 4, 10, 12, 17), (0, 1, 8, 11, 13, 17))
seven = ((0, 1, 4, 5, 11, 13, 16), (0, 1, 5, 10, 12, 13, 16))
eight = ((0, 1, 2, 3, 8, 11, 13, 15), (0, 1, 2, 8, 10, 12, 13, 15))


def reconstruct(r):
    # Give the solver only the bag and the longer end gap.
    D, b = bag(r), max(ends(r))
    L = D[-1]
    a = L - D[-2]
    frame = (0, a, L-b, L)
    rest = list(D)
    for length in bag(frame):
        rest.remove(length)  # one copy
    N = L-a-b
    g = sum(rest) - 2*(L+N)
    rest.remove(g)
    small = rest[0]
    large = N-g-small
    for u in (small, large):
        v = N-g-u
        if L-min(a+u, b+v) == rest[-1]:
            return (0, a, a+u, a+u+g, L-b, L)
    raise AssertionError('No valid placement')


def census(n, limit):
    # Partition by span to keep memory bounded. A bag determines its span.
    count = 0
    sizes = Counter()
    doubles, failures = [], []
    for L in range(n-1, limit+1):
        seen = {}
        for inner in combinations(range(1, L), n-2):
            r = (0,) + inner + (L,)
            rev = mirror(r)
            if rev < r:
                continue
            count += 1
            if n == 6:
                assert reconstruct(r) in (r, rev)
            seen.setdefault(bag(r), []).append(r)
        for group in seen.values():
            sizes[len(group)] += 1
            if len(group) > 1:
                for a, b in combinations(group, 2):
                    doubles.append((a, b))
                    if ends(a) == ends(b):
                        failures.append((a, b))
    # Raw rulers = choose all positive marks. Symmetric rulers choose pairs
    # strictly below the midpoint; an odd mark count also needs the midpoint.
    raw = comb(limit, n-1)
    symmetric = sum(comb((L-1)//2, (n-2)//2) for L in range(n-1, limit+1)
                    if n % 2 == 0 or L % 2 == 0)
    assert 2*count == raw + symmetric
    print(f'{n} marks, span <= {limit}: {count:,} up to reflection; '
          f'bag sizes {dict(sizes)}; same ends: {len(failures)}')
    return doubles, failures


def block(r):
    return (0, *range(3, r), r+1, r+2)


def join(r, s):
    return block(r) + tuple(r+16+x for x in block(s))


if __name__ == '__main__':
    for a, b in (six, bloom, seven, eight):
        verify_pair(a, b, len(a) >= 7)
        print(a, b, ends(a), ends(b), bag(a))
    for n in range(9, 72):
        verify_pair(join(4, n-4), join(n-4, 4), True)
    pairs, failures = census(6, 44)
    assert len(pairs) == 50 and pairs[0] == six and bloom in pairs and not failures
    pairs, failures = census(7, 16)
    assert failures == [seven]
    print('All checks passed.')
