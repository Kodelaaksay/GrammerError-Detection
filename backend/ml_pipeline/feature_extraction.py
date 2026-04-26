import nltk
from collections import Counter

# Ensure models are downloaded (if they aren't already)
import ssl

try:
    _create_unverified_https_context = ssl._create_unverified_context
except AttributeError:
    pass
else:
    ssl._create_default_https_context = _create_unverified_https_context

try:
    nltk.data.find('tokenizers/punkt')
    nltk.data.find('tokenizers/punkt_tab')
    nltk.data.find('taggers/averaged_perceptron_tagger_eng')
except LookupError:
    nltk.download('punkt')
    nltk.download('punkt_tab')
    nltk.download('averaged_perceptron_tagger')
    nltk.download('averaged_perceptron_tagger_eng')

def extract_features(sentence: str) -> dict:
    """
    Extracts NLP features from a sentence to be used by the ML classification model.
    """
    tokens = nltk.word_tokenize(sentence)
    pos_tags = nltk.pos_tag(tokens)
    
    # Feature 1: Word Count
    word_count = len(tokens)
    
    # Feature 2: POS counts
    pos_counts = Counter([tag for word, tag in pos_tags])
    
    # Feature 3: Noun to Verb ratio
    nouns = sum([count for tag, count in pos_counts.items() if tag.startswith('NN')])
    verbs = sum([count for tag, count in pos_counts.items() if tag.startswith('VB')])
    nv_ratio = nouns / verbs if verbs > 0 else nouns
    
    # Feature 4: Detect consecutive duplicate words (basic error indicator)
    has_duplicate_words = 0
    for i in range(len(tokens) - 1):
        if tokens[i].lower() == tokens[i+1].lower() and tokens[i].isalpha():
            has_duplicate_words = 1
            break
            
    # Assemble feature vector dictionary
    features = {
        'word_count': word_count,
        'noun_count': nouns,
        'verb_count': verbs,
        'nv_ratio': float(nv_ratio),
        'has_duplicate_words': has_duplicate_words,
        'num_adjectives': sum([count for tag, count in pos_counts.items() if tag.startswith('JJ')]),
        'num_adverbs': sum([count for tag, count in pos_counts.items() if tag.startswith('RB')]),
    }
    
    return features
