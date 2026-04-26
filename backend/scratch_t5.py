import difflib
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

def test_t5():
    tokenizer = AutoTokenizer.from_pretrained("prithivida/grammar_error_correcter_v1")
    model = AutoModelForSeq2SeqLM.from_pretrained("prithivida/grammar_error_correcter_v1")
    original = "This are a bad grammar sentence. He do not like apples."
    sentences = ["This are a bad grammar sentence.", "He do not like apples."]
    
    for text in sentences:
        print(f"Original: {text}")
        inputs = tokenizer("grammar: " + text, return_tensors="pt")
        outputs = model.generate(**inputs, max_length=128)
        corrected = tokenizer.decode(outputs[0], skip_special_tokens=True)
        print(f"Corrected: {corrected}")
        
        matcher = difflib.SequenceMatcher(None, text, corrected)
        for tag, i1, i2, j1, j2 in matcher.get_opcodes():
            if tag != 'equal':
                orig_span = text[i1:i2]
                corr_span = corrected[j1:j2]
                print(f"  Change at {i1}-{i2}: '{orig_span}' -> '{corr_span}'")

if __name__ == "__main__":
    test_t5()

