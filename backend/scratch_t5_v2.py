import difflib
import re
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

def _split_sentences(text: str):
    spans = []
    for m in re.finditer(r"[^.!?\n]+[.!?\n]*", text):
        s = m.group(0)
        cleaned = s.strip()
        if cleaned:
            start = m.start() + s.find(cleaned)
            end = start + len(cleaned)
            spans.append((start, end, cleaned))
    return spans

def test_correction():
    tokenizer = AutoTokenizer.from_pretrained("prithivida/grammar_error_correcter_v1")
    model = AutoModelForSeq2SeqLM.from_pretrained("prithivida/grammar_error_correcter_v1")
    
    text = "This are a bad grammar sentence. He do not like apples."
    sentences = _split_sentences(text)
    
    for start_idx, end_idx, sentence_text in sentences:
        print(f"Orig: {sentence_text} ({start_idx}-{end_idx})")
        
        inputs = tokenizer("gec: " + sentence_text, return_tensors="pt")
        outputs = model.generate(**inputs, max_length=128)
        corrected = tokenizer.decode(outputs[0], skip_special_tokens=True)
        print(f"Corr: {corrected}")
        
        matcher = difflib.SequenceMatcher(None, sentence_text, corrected)
        for tag, i1, i2, j1, j2 in matcher.get_opcodes():
            if tag != 'equal':
                orig_span = sentence_text[i1:i2]
                corr_span = corrected[j1:j2]
                print(f"  Change: '{orig_span}' -> '{corr_span}' at {start_idx + i1}")

if __name__ == "__main__":
    test_correction()
