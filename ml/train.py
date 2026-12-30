import numpy as np
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import adjusted_rand_score, silhouette_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import FunctionTransformer, StandardScaler
from threadpoolctl import threadpool_limits

SEED = 42
REPEATS = 100
CHOSEN = 'log1p + StandardScaler'


def preprocess(log):
    steps = [FunctionTransformer(np.log1p)] if log else []
    return make_pipeline(*steps, StandardScaler())


def fit_sorted(X, Z, k):
    model = KMeans(k, init='k-means++', n_init=20, random_state=SEED).fit(Z)
    totals = X.sum(axis=1)
    order = np.argsort([np.median(totals[model.labels_ == i]) for i in range(k)])
    order = order[::-1]
    model.cluster_centers_ = model.cluster_centers_[order].copy()
    model.labels_ = np.argsort(order)[model.labels_].astype(np.int32)
    return model


def stability(X, log, k, labels, repeats):
    rng = np.random.default_rng(SEED)
    scores = []
    for i in range(repeats):
        sample = X[rng.integers(len(X), size=len(X))]
        pipe = preprocess(log)
        model = KMeans(k, n_init=10, random_state=SEED + i + 1).fit(pipe.fit_transform(sample))
        scores.append(adjusted_rand_score(labels, model.predict(pipe.transform(X))))
    return float(np.mean(scores)), float(np.quantile(scores, .1))


def train(X, repeats=REPEATS):
    evaluation = []
    with threadpool_limits(limits=1):
        for log in (False, True):
            pipe = preprocess(log)
            Z = pipe.fit_transform(X)
            for k in range(2, 9):
                model = fit_sorted(X, Z, k)
                ari, p10 = stability(X, log, k, model.labels_, repeats)
                row = dict(preprocessing=CHOSEN if log else 'StandardScaler', k=k,
                           silhouette=float(silhouette_score(Z, model.labels_)), inertia=model.inertia_,
                           sizes=np.bincount(model.labels_).tolist(), stability_ari=ari, ari_p10=p10)
                evaluation.append(row)
                if log and k == 3:
                    package = dict(preprocess=pipe, kmeans=model, pca=PCA(2, svd_solver='full').fit(Z))
    return package, evaluation
