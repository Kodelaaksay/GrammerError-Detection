from grammar_checker import GrammarChecker

def test_grammar_checker():
    checker = GrammarChecker()
    checker.warmup() # this will initialize and run one test
    text = "This are a bad grammar sentence. He do not like apples."
    matches = checker.check(text)
    
    print(f"Original text: {text}")
    print(f"Matches found: {len(matches)}")
    for m in matches:
        print(f" - [{m.offset}:{m.offset+m.length}] '{text[m.offset:m.offset+m.length]}' -> '{m.replacements[0]}'")

    corrected, changes = checker.apply_matches(text)
    print(f"Corrected: {corrected} (Changes: {changes})")

if __name__ == "__main__":
    test_grammar_checker()
