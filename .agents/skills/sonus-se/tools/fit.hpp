// From a WAV to a formula: steady partials first (pitch, level over time, how they wander), then what is left as
// bands of noise, corrected until the bands of the formula measure like the bands of the WAV.
#pragma once
#include <complex>

#include "wav.hpp"

namespace fit {

using io::Samples;
inline constexpr double kRate = 48000.0;

inline double db_of(double rms) { return rms > 1e-8 ? 20.0 * std::log10(rms) : -160.0; }

// ---------------------------------------------------------------- measuring

struct Look {
    double length = 0, onset = 0, peak = 0, loud = 0, fall = 0, centre = 0;  // s, s, linear, dB RMS of the loudest 50 ms, s from peak to -40 dB, Hz
    double share[5] = {};  // dB of the energy below 150, 500, 2000, 6000 and above
    std::vector<std::pair<double, double>> lines;  // strongest spectral lines: Hz, dB below the strongest
};

// Partials that stand clear of their surroundings in `a` and are missing or elsewhere in `b`, in Hz.
std::vector<double> lost_partials(const Samples& a, const Samples& b);

inline Look look(const Samples& x) {
    Look l;
    l.length = static_cast<double>(x.size()) / kRate;
    std::size_t top = 0;
    for (std::size_t i = 0; i < x.size(); ++i) if (std::fabs(x[i]) > std::fabs(x[top])) top = i;
    l.peak = x.empty() ? 0 : std::fabs(x[top]);
    std::size_t on = 0;
    while (on + 1 < x.size() && std::fabs(x[on]) < 0.05 * l.peak) ++on;
    l.onset = static_cast<double>(on) / kRate;
    Samples sum(x.size() + 1, 0.0);
    for (std::size_t i = 0; i < x.size(); ++i) sum[i + 1] = sum[i] + x[i] * x[i];
    const std::size_t w = 2400, s = 240;
    double most = 0, last = static_cast<double>(on);
    for (std::size_t i = 0; i < x.size(); i += s / 2) most = std::max(most, (sum[std::min(x.size(), i + w)] - sum[i]) / static_cast<double>(w));
    double short_top = 0;
    for (std::size_t i = 0; i < x.size(); i += s / 2) short_top = std::max(short_top, sum[std::min(x.size(), i + s)] - sum[i]);
    for (std::size_t i = 0; i < x.size(); i += s / 2) if (sum[std::min(x.size(), i + s)] - sum[i] > 1e-4 * short_top) last = static_cast<double>(std::min(x.size(), i + s));
    l.loud = 10.0 * std::log10(most + 1e-16);
    l.fall = std::max(0.0, last - static_cast<double>(on)) / kRate;
    std::size_t n = 4096;
    while (n < x.size() && n < 262144) n <<= 1;
    std::vector<double> re(n, 0.0), im(n, 0.0);
    std::copy(x.begin(), x.begin() + static_cast<std::ptrdiff_t>(std::min(n, x.size())), re.begin());
    io::fft(re, im);
    double all = 1e-30, turn = 0, part[5] = {};
    std::vector<double> p(n / 2);
    for (std::size_t i = 1; i < p.size(); ++i) {
        const double hz = static_cast<double>(i) * kRate / static_cast<double>(n);
        p[i] = re[i] * re[i] + im[i] * im[i];
        all += p[i]; turn += p[i] * hz;
        part[hz < 150 ? 0 : hz < 500 ? 1 : hz < 2000 ? 2 : hz < 6000 ? 3 : 4] += p[i];
    }
    l.centre = turn / all;
    for (int i = 0; i < 5; ++i) l.share[i] = 10.0 * std::log10(part[i] / all + 1e-9);
    std::vector<double> q = p;
    double first = 0;
    for (int k = 0; k < 8; ++k) {
        const std::size_t i = static_cast<std::size_t>(std::max_element(q.begin(), q.end()) - q.begin());
        if (q[i] <= 0) break;
        if (k == 0) first = q[i];
        const double hz = static_cast<double>(i) * kRate / static_cast<double>(n), db = 10.0 * std::log10(q[i] / first);
        if (db < -40) break;
        l.lines.push_back({hz, db});
        for (std::size_t j = 0; j < q.size(); ++j) if (std::fabs(static_cast<double>(j) * kRate / static_cast<double>(n) - hz) < std::max(15.0, 0.03 * hz)) q[j] = 0;
    }
    return l;
}

// Mean difference in dB over 24 bands and steps of 10 ms, wherever one of the two is within 45 dB of the loudest cell.
inline double distance_at(const Samples& a, const Samples& b, double offset_s) {
    std::vector<double> e;
    for (int i = 0; i <= 24; ++i) e.push_back(60.0 * std::pow(16000.0 / 60.0, i / 24.0));
    const auto shift = static_cast<std::ptrdiff_t>(std::lround(offset_s * kRate));
    std::vector<std::vector<double>> ga, gb;
    double top = 1e-20;
    constexpr std::size_t kN = 1024;
    auto cells = [&](const Samples& x, std::ptrdiff_t from) {
        const std::vector<double> p = io::spectrum(x, from, kN);
        std::vector<double> c(24, 0.0);
        for (std::size_t k = 0; k < 24; ++k) {
            // Bands narrower than a bin take their share of it.
            const double lo = e[k] * kN / kRate, hi = e[k + 1] * kN / kRate;
            for (auto i = static_cast<std::size_t>(lo); i <= static_cast<std::size_t>(hi) && i < p.size(); ++i) c[k] += p[i] * std::max(0.0, std::min(hi, static_cast<double>(i) + 1.0) - std::max(lo, static_cast<double>(i)));
            top = std::max(top, c[k]);
        }
        return c;
    };
    const auto end = static_cast<std::ptrdiff_t>(std::max(a.size(), b.size()));
    for (std::ptrdiff_t i = -static_cast<std::ptrdiff_t>(kN / 2); i < end; i += 480) { ga.push_back(cells(a, i)); gb.push_back(cells(b, i + shift)); }
    double sum = 0, count = 0;
    const double floor = top * std::pow(10.0, -4.5);
    for (std::size_t t = 0; t < ga.size(); ++t) for (std::size_t k = 0; k < 24; ++k) {
        if (std::max(ga[t][k], gb[t][k]) < floor) continue;
        sum += std::fabs(10.0 * std::log10(std::max(floor * 0.1, ga[t][k]) / std::max(floor * 0.1, gb[t][k])));
        count += 1;
    }
    return count > 0 ? sum / count : 0.0;
}

// How many seconds later `b` runs than `a`, from their loudness over time; 0 unless moving it clearly fits better.
inline double later(const Samples& a, const Samples& b) {
    auto course = [](const Samples& x) {
        std::vector<double> e;
        for (std::size_t i = 0; i < x.size(); i += 48) {
            double sum = 0;
            for (std::size_t j = i; j < std::min(x.size(), i + 240); ++j) sum += x[j] * x[j];
            e.push_back(std::pow(sum, 0.25));
        }
        return e;
    };
    const std::vector<double> ea = course(a), eb = course(b);
    auto match = [&](std::ptrdiff_t lag) {
        double sum = 0;
        for (std::ptrdiff_t i = std::max<std::ptrdiff_t>(0, -lag); i < static_cast<std::ptrdiff_t>(ea.size()) && i + lag < static_cast<std::ptrdiff_t>(eb.size()); ++i) sum += ea[static_cast<std::size_t>(i)] * eb[static_cast<std::size_t>(i + lag)];
        return sum;
    };
    const double here = match(0);
    double best = here;
    std::ptrdiff_t at = 0;
    for (std::ptrdiff_t lag = -static_cast<std::ptrdiff_t>(ea.size()); lag < static_cast<std::ptrdiff_t>(eb.size()); ++lag) {
        if (const double m = match(lag); m > best) { best = m; at = lag; }
    }
    return best > 1.01 * here ? static_cast<double>(at) * 0.001 : 0.0;
}

inline std::vector<double> lost_partials(const Samples& a, const Samples& b) {
    std::size_t n = 8192;
    while (n < 2 * std::max(a.size(), b.size()) && n < 262144) n <<= 1;
    auto power = [&](const Samples& x) {
        std::vector<double> re(n, 0.0), im(n, 0.0), p(n / 2);
        std::copy(x.begin(), x.begin() + static_cast<std::ptrdiff_t>(std::min(n, x.size())), re.begin());
        io::fft(re, im);
        for (std::size_t i = 1; i < p.size(); ++i) p[i] = re[i] * re[i] + im[i] * im[i];
        return p;
    };
    const std::vector<double> pa = power(a), pb = power(b);
    const double bin = kRate / static_cast<double>(n);
    std::vector<double> q = pa, out;
    double strongest = 0;
    for (int k = 0; k < 12; ++k) {
        const auto i = static_cast<std::size_t>(std::max_element(q.begin() + static_cast<std::ptrdiff_t>(60.0 / bin), q.end()) - q.begin());
        if (k == 0) strongest = q[i];
        if (q[i] <= 0 || q[i] < 0.01 * strongest) break;
        const double hz = static_cast<double>(i) * bin;
        std::vector<double> near_by;
        for (auto j = static_cast<std::size_t>(0.8 * hz / bin); j < pa.size() && static_cast<double>(j) * bin < 1.25 * hz; ++j) near_by.push_back(pa[j]);
        std::nth_element(near_by.begin(), near_by.begin() + static_cast<std::ptrdiff_t>(near_by.size() / 2), near_by.end());
        std::size_t l = i, r = i;  // its width: down to a quarter of the power
        while (l > 1 && pa[l - 1] > 0.25 * pa[i]) --l;
        while (r + 1 < pa.size() && pa[r + 1] > 0.25 * pa[i]) ++r;
        const double wide = 0.02 * hz + 0.5 * static_cast<double>(r - l) * bin + bin;  // a third of a semitone and its own width
        double in_a = 0, in_b = 0;
        for (auto j = static_cast<std::size_t>(std::max(bin, hz - wide) / bin); j < pa.size() && static_cast<double>(j) * bin <= hz + wide; ++j) { in_a += pa[j]; in_b += pb[j]; }
        // The strongest line of a noise is some 12 dB above its surroundings, a partial more.
        if (pa[i] > 63.0 * near_by[near_by.size() / 2] && static_cast<double>(r - l) * bin < 0.05 * hz && in_b < 0.1 * in_a) out.push_back(hz);
        for (auto j = static_cast<std::size_t>(0.95 * hz / bin); j < q.size() && static_cast<double>(j) * bin < 1.05 * hz; ++j) q[j] = 0;
    }
    return out;
}

// The same with the starts laid over each other: as recorded, at the first loud sample, or 2 ms around it.
inline double distance(const Samples& a, const Samples& b) {
    const double d = look(b).onset - look(a).onset;
    double best = 1e9;
    for (const double o : {0.0, d, d - 0.002, d + 0.002}) best = std::min(best, distance_at(a, b, o));
    return best;
}

// Fewest points whose straight lines stay within `tolerance` dB of the curve; never more than `most`.
inline se::Env simplified(const se::Env& curve, double tolerance, std::size_t most) {
    if (curve.size() < 3) return curve;
    for (;; tolerance *= 1.25) {
        std::vector<bool> keep(curve.size(), false);
        keep.front() = keep.back() = true;
        std::vector<std::pair<std::size_t, std::size_t>> open{{0, curve.size() - 1}};
        while (!open.empty()) {
            const auto [a, b] = open.back();
            open.pop_back();
            double worst = tolerance;
            std::size_t at = 0;
            for (std::size_t i = a + 1; i < b; ++i) {
                const double line = curve[a].db + (curve[b].db - curve[a].db) * (curve[i].t - curve[a].t) / (curve[b].t - curve[a].t);
                if (std::fabs(curve[i].db - line) > worst) { worst = std::fabs(curve[i].db - line); at = i; }
            }
            if (at != 0) { keep[at] = true; open.push_back({a, at}); open.push_back({at, b}); }
        }
        se::Env out;
        for (std::size_t i = 0; i < curve.size(); ++i) {
            if (keep[i]) out.push_back(curve[i]);
        }
        if (out.size() <= most) return out;
    }
}

struct Report {
    int tones = 0, noises = 0;
    double tonal_share = 0;  // of the energy, 0..1
    double density = 0;
    double crackle = 0;      // how spiky the remainder is; 0 for smooth noise
};

// The signal around `hz`, brought down to 0 Hz and smoothed by a Gaussian of deviation `smooth` seconds; one value per `hop`.
inline std::vector<std::complex<double>> around(const Samples& x, double hz, double smooth, std::size_t hop) {
    const auto reach = static_cast<std::ptrdiff_t>(3.0 * smooth * kRate);
    std::vector<double> w(static_cast<std::size_t>(2 * reach + 1));
    double sum = 0;
    for (std::size_t i = 0; i < w.size(); ++i) {
        const double d = static_cast<double>(static_cast<std::ptrdiff_t>(i) - reach) / (smooth * kRate);
        sum += w[i] = std::exp(-0.5 * d * d);
    }
    std::vector<double> c(x.size()), s(x.size());
    for (std::size_t i = 0; i < x.size(); ++i) {
        const double a = 2.0 * se::kPi * std::fmod(hz * static_cast<double>(i) / kRate, 1.0);
        c[i] = x[i] * std::cos(a);
        s[i] = -x[i] * std::sin(a);
    }
    std::vector<std::complex<double>> z(x.size() / hop + 1);
    for (std::size_t k = 0; k < z.size(); ++k) {
        const auto mid = static_cast<std::ptrdiff_t>(k * hop);
        double re = 0, im = 0;
        for (std::ptrdiff_t i = std::max<std::ptrdiff_t>(0, mid - reach); i <= std::min(static_cast<std::ptrdiff_t>(x.size()) - 1, mid + reach); ++i) {
            const double g = w[static_cast<std::size_t>(i - mid + reach)];
            re += g * c[static_cast<std::size_t>(i)];
            im += g * s[static_cast<std::size_t>(i)];
        }
        z[k] = {2.0 * re / sum, 2.0 * im / sum};
    }
    return z;
}

inline double energy(const Samples& x) {
    double sum = 0;
    for (const double v : x) sum += v * v;
    return sum;
}

inline int partials(Samples& left, se::Sound& out, int most, bool brief) {
    std::size_t n = 4096;
    while (n < left.size() + 2048 && n < 131072) n <<= 1;
    const double bin = kRate / static_cast<double>(n), whole = energy(left);
    std::vector<bool> used(n / 2 + 1, false);
    // `brief`: also takes broad, quickly damped partials (a knock); in a hiss that would only waste lines.
    int found = 0;
    for (int tries = 0; found < most && tries < 6 * most; ++tries) {
        std::vector<double> re(n, 0.0), im(n, 0.0);
        std::copy(left.begin(), left.begin() + static_cast<std::ptrdiff_t>(std::min(left.size(), n)), re.begin());
        io::fft(re, im);
        std::vector<double> p(n / 2 + 1);
        for (std::size_t i = 0; i < p.size(); ++i) p[i] = re[i] * re[i] + im[i] * im[i];
        std::size_t best = 0;
        for (auto i = static_cast<std::size_t>(30.0 / bin); i < p.size() && static_cast<double>(i) * bin < 18000; ++i) {
            if (!used[i] && p[i] > (best == 0 ? 0.0 : p[best])) best = i;
        }
        if (best == 0) break;
        double hz = static_cast<double>(best) * bin;
        auto refuse = [&](double width) {
            for (auto i = static_cast<std::size_t>(std::max(0.0, hz - width) / bin); i < used.size() && static_cast<double>(i) * bin <= hz + width; ++i) used[i] = true;
        };
        // A partial stands out of its surroundings; the strongest line of a noise doesn't.
        std::vector<double> near;
        const double reach = std::max(60.0, 0.12 * hz);
        for (auto i = static_cast<std::size_t>(std::max(0.0, hz - reach) / bin); i < p.size() && static_cast<double>(i) * bin < hz + reach; ++i) near.push_back(p[i]);
        std::nth_element(near.begin(), near.begin() + static_cast<std::ptrdiff_t>(near.size() / 2), near.end());
        if (10.0 * std::log10(p[best] / (near[near.size() / 2] + 1e-30)) < (hz < 200 || brief ? 9.0 : 15.0)) { refuse(0.5 * reach / 6.0); continue; }

        const double smooth = std::clamp(5.0 / hz, 0.0025, 0.020);
        constexpr std::size_t kHop = 48;
        std::vector<std::complex<double>> z = around(left, hz, smooth, kHop);
        std::size_t top = 0;
        for (std::size_t k = 0; k < z.size(); ++k) if (std::abs(z[k]) > std::abs(z[top])) top = k;
        // True pitch: how fast the phase turns where the partial is strong.
        double turn = 0, weight = 0;
        for (std::size_t k = 1; k < z.size(); ++k) {
            const double w = std::min(std::norm(z[k]), std::norm(z[k - 1]));
            if (w < 0.05 * std::norm(z[top])) continue;
            turn += w * std::arg(z[k] * std::conj(z[k - 1]));
            weight += w;
        }
        const double shift = weight > 0 ? turn / weight / (2.0 * se::kPi) * kRate / kHop : 0.0;
        if (std::fabs(shift) < 0.2 / smooth) {
            hz += shift;
            z = around(left, hz, smooth, kHop);
        }
        top = 0;
        for (std::size_t k = 0; k < z.size(); ++k) if (std::abs(z[k]) > std::abs(z[top])) top = k;
        const double peak = db_of(std::abs(z[top]));
        std::size_t a = top, b = top;
        while (a > 0 && db_of(std::abs(z[a - 1])) > peak - 45) --a;
        while (b + 1 < z.size() && db_of(std::abs(z[b + 1])) > peak - 45) ++b;
        se::Env curve;
        for (std::size_t k = a; k <= b; ++k) curve.push_back({static_cast<double>(k * kHop) / kRate, db_of(std::abs(z[k]))});
        // The smoothing blurs a sudden start: from half to -1 dB in 1.23 deviations. If the rise is hardly slower, it was sudden:
        // the start is where the blurred curve passes half, and the decay is carried back to it.
        double half = curve.front().t;
        for (std::size_t k = 1; k < curve.size() && curve[k].t <= static_cast<double>(top * kHop) / kRate; ++k) {
            if (curve[k - 1].db < peak - 6 && curve[k].db >= peak - 6) half = curve[k].t;
        }
        double full = static_cast<double>(top * kHop) / kRate;  // not the maximum itself: in a long decay it comes late
        for (std::size_t k = curve.size(); k-- > 0;) if (curve[k].t >= half && curve[k].t <= full && curve[k].db >= peak - 1) full = curve[k].t;
        const bool sudden = full - half < 1.7 * smooth;
        if (sudden) {
            se::Env tail;
            for (const se::Point& q : curve) if (q.t >= half + 1.8 * smooth) tail.push_back(q);
            if (tail.size() >= 4) {
                const std::size_t m = std::max<std::size_t>(3, std::min(tail.size() - 1, static_cast<std::size_t>(2.5 * smooth * kRate / kHop)));
                const double slope = std::min(0.0, (tail[m].db - tail[0].db) / (tail[m].t - tail[0].t));
                const double begin = std::min(tail[0].db - slope * (tail[0].t - half), peak + 9);
                curve = {{half, begin}};
                curve.insert(curve.end(), tail.begin(), tail.end());
            }
        }
        const se::Env line = simplified(curve, 1.5, 8);
        // How it wanders around the lines.
        double cents = 0, sway = 0, turns = 0, count = 0, mean = 0;
        for (std::size_t k = a + 1; k <= b; ++k) {
            if (std::abs(z[k]) < 0.2 * std::abs(z[top]) || static_cast<double>(k * kHop) / kRate < half + 2.5 * smooth) continue;
            const double c = 1200.0 * std::log2(std::max(0.5, 1.0 + std::arg(z[k] * std::conj(z[k - 1])) / (2.0 * se::kPi) * kRate / kHop / hz));
            cents += c * c; mean += c; count += 1;
            const double d = db_of(std::abs(z[k])) - se::level_at(line, static_cast<double>(k * kHop) / kRate);
            sway += d * d;
            turns += 1;
        }
        se::Tone t;
        t.hz = hz;
        t.at = 0;
        t.env = line;
        if (sudden) t.env.insert(t.env.begin(), {std::max(0.0, half - 0.0007), line.front().db - 45});
        if (t.env.size() > 1 && t.env[1].t <= t.env[0].t) t.env.erase(t.env.begin());
        t.env.push_back({t.env.back().t + 0.01, t.env.back().db - 25});
        if (count > 20) {
            t.wander = std::min(60.0, std::sqrt(std::max(0.0, cents / count - (mean / count) * (mean / count))));
            t.flutter = std::min(4.0, std::sqrt(sway / turns));
            if (t.wander < 1.0) t.wander = 0;
            if (t.flutter < 0.4) t.flutter = 0;
        }
        const double start = t.env.front().t;
        {
            const auto k = std::min(z.size() - 1, std::max(top, static_cast<std::size_t>((half + 2.0 * smooth) * kRate / kHop)));
            const double turned = std::arg(z[k]) / (2.0 * se::kPi) + 0.25 + hz * start;  // sine
            t.phase = turned - std::floor(turned);
        }
        // Take it out: its measured course, continued back to its start.
        Samples rest = left;
        for (std::size_t i = 0; i < rest.size(); ++i) {
            const double sec = static_cast<double>(i) / kRate;
            const double g = se::gain_of(se::level_at(t.env, sec));
            if (g <= 0) continue;
            const double pos = std::clamp(sec, sudden ? half + 1.8 * smooth : 0.0, 1e9) * kRate / kHop;
            const auto k = std::min(z.size() - 1, static_cast<std::size_t>(pos));
            const auto q = std::min(z.size() - 1, k + 1);
            const std::complex<double> v = z[k] + (z[q] - z[k]) * std::min(1.0, pos - static_cast<double>(k));
            const double size = std::abs(v) > 1e-12 ? (sec < half + 1.8 * smooth && sudden ? g : std::abs(v)) / std::abs(v) : 0.0;
            const double angle = 2.0 * se::kPi * std::fmod(hz * sec, 1.0);
            rest[i] -= size * (v.real() * std::cos(angle) - v.imag() * std::sin(angle));
        }
        const double gone = energy(left) - energy(rest);
        const double lasts = curve.back().t - curve.front().t;
        if (gone < (brief ? 0.004 : 0.0004) * whole || lasts * hz < 5) { refuse(std::max(2.0 * bin, 0.25 / smooth)); continue; }
        left = rest;
        out.tones.push_back(t);
        ++found;
    }
    return found;
}

inline std::vector<double> edges() {
    return {40, 90, 160, 260, 400, 600, 850, 1200, 1700, 2400, 3400, 4800, 6800, 9600, 13500, 19000};
}

// The band's RMS level over time, in windows short enough for its attack.
inline se::Env course(const Samples& x, double lo, double hi, double window) {
    se::Band band(lo, hi, kRate);
    Samples square(x.size() + 1, 0.0);
    for (std::size_t i = 0; i < x.size(); ++i) {
        const double y = band.run(x[i]);
        square[i + 1] = square[i] + y * y;
    }
    se::Env out;
    const auto w = static_cast<std::size_t>(window * kRate);
    for (std::size_t i = 0; i < x.size(); i += std::max<std::size_t>(1, w / 2)) {
        const std::size_t a = i > w / 2 ? i - w / 2 : 0, b = std::min(x.size(), i + w / 2 + 1);
        out.push_back({static_cast<double>(i) / kRate, db_of(std::sqrt((square[b] - square[a]) / static_cast<double>(b - a)))});
    }
    return out;
}
inline double window_for(double lo) { return std::clamp(3.0 / lo, 0.0015, 0.025); }

// Excess kurtosis of the sound after its own envelope is taken out: 0 for smooth noise, large for crackle.
// `blows_out`: how many single blows stand out; two or three are attacks, not crackle.
inline double spikiness(const Samples& x, int* blows_out = nullptr) {
    se::Band band(1000, 12000, kRate);
    Samples y(x.size()), sum(x.size() + 1, 0.0);
    for (std::size_t i = 0; i < x.size(); ++i) { y[i] = band.run(x[i]); sum[i + 1] = sum[i] + y[i] * y[i]; }
    double top = 0, m2 = 0, m4 = 0, n = 0;
    int blows = 0;
    const std::size_t w = 960;
    std::size_t quiet = 0;
    std::vector<double> rms(x.size());
    for (std::size_t i = 0; i < x.size(); ++i) {
        const std::size_t a = i > w ? i - w : 0, b = std::min(x.size(), i + w);
        top = std::max(top, rms[i] = std::sqrt((sum[b] - sum[a]) / static_cast<double>(b - a)));
    }
    for (std::size_t i = 0; i < x.size(); ++i) {
        if (rms[i] < 0.1 * top) continue;
        const double v = y[i] / rms[i];
        if (std::fabs(v) > 4.0 && i >= quiet) { ++blows; quiet = i + 96; }
        m2 += v * v; m4 += v * v * v * v; n += 1;
    }
    if (blows_out != nullptr) *blows_out = blows;
    return n > 0 ? m4 / n / std::pow(m2 / n, 2) - 3.0 : 0.0;
}

inline std::string text_of(const se::Sound& s);

inline se::Sound from_wav_once(Samples x, const std::string& name, int most_tones, bool brief, Report& report, double& miss_out) {
    double peak = 0;
    for (const double v : x) peak = std::max(peak, std::fabs(v));
    // From just before the first audible sample to the end of the audible part.
    std::size_t a = 0, b = x.size();
    while (a + 1 < b && std::fabs(x[a]) < peak * 0.003) ++a;
    while (b > a + 1 && std::fabs(x[b - 1]) < peak * 0.001) --b;
    constexpr std::size_t kLead = 96;  // 2 ms of room for the attacks
    Samples cut(kLead, 0.0);
    for (std::size_t i = 0; i < std::min(kLead, a); ++i) cut[kLead - 1 - i] = x[a - 1 - i];
    cut.insert(cut.end(), x.begin() + static_cast<std::ptrdiff_t>(a), x.begin() + static_cast<std::ptrdiff_t>(b));
    x = std::move(cut);
    for (double& v : x) v /= std::max(1e-12, peak);
    se::Sound s;
    s.name = name;
    s.length = static_cast<double>(x.size()) / kRate + 0.02;
    s.peak = std::clamp(peak, 0.001, 1.0);
    Samples left = x;
    report.tones = partials(left, s, most_tones, brief);
    report.tonal_share = std::clamp(1.0 - energy(left) / std::max(1e-12, energy(x)), 0.0, 1.0);

    // Without tones, their attacks would go missing in the noise: measure the bands of what is left.
    double loudest = -160;
    const std::vector<double> e = edges();
    std::vector<se::Env> want;
    for (std::size_t i = 0; i + 1 < e.size(); ++i) {
        want.push_back(course(left, e[i], e[i + 1], window_for(e[i])));
        for (const se::Point& p : want.back()) loudest = std::max(loudest, p.db);
    }
    const double floor = loudest - 48;
    auto build = [&](double density) {
        s.noises.clear();
        std::vector<std::size_t> from;
        for (std::size_t i = 0; i < want.size(); ++i) {
            se::Env curve;
            double top = -160;
            std::size_t first = want[i].size(), last = 0;
            for (std::size_t k = 0; k < want[i].size(); ++k) {
                top = std::max(top, want[i][k].db);
                if (want[i][k].db > floor) { first = std::min(first, k); last = k; }
            }
            if (top < floor + 6 || first >= last) continue;
            for (std::size_t k = first; k <= last; ++k) curve.push_back({want[i][k].t, std::max(floor - 3, want[i][k].db)});
            se::Noise n;
            n.lo = e[i]; n.hi = e[i + 1]; n.density = density; n.group = density > 0 ? 1 : 0;
            n.env = simplified(curve, 2.5, 12);
            const double begin = n.env.front().t;
            if (begin > 0.0015) n.env.insert(n.env.begin(), {begin - 0.0015, n.env.front().db - 30});
            n.env.push_back({n.env.back().t + 0.01, n.env.back().db - 25});
            s.noises.push_back(n);
            from.push_back(i);
        }
        // Neighbouring bands overlap: measure the formula the same way and correct each band's level.
        se::Sound only = s;
        only.tones.clear();
        for (int round = 0; round < 4; ++round) {
            only.noises = s.noises;
            std::vector<double> shift(s.noises.size(), 0.0);
            const std::uint64_t seeds = density > 0 ? 8 : 3;  // crackle differs more from seed to seed
            for (std::uint64_t seed = 1; seed <= seeds; ++seed) {
                const Samples made = se::render_raw(only, kRate, seed);
                for (std::size_t k = 0; k < s.noises.size(); ++k) {
                    const se::Env got = course(made, s.noises[k].lo, s.noises[k].hi, window_for(s.noises[k].lo));
                    double sum = 0, weight = 0, power_want = 1e-20, power_got = 1e-20;
                    for (std::size_t j = 0; j < std::min(got.size(), want[from[k]].size()); ++j) {
                        const double w = std::pow(10.0, std::max(floor, want[from[k]][j].db) / 20.0);
                        if (want[from[k]][j].db <= floor) continue;
                        sum += w * std::clamp(want[from[k]][j].db - got[j].db, -20.0, 20.0);
                        weight += w;
                        power_want += std::pow(10.0, want[from[k]][j].db / 10.0);
                        power_got += std::pow(10.0, got[j].db / 10.0);
                    }
                    // Between two blows crackle is silent, so its mean level in dB says little: compare the energy.
                    if (density > 0) { sum = std::clamp(10.0 * std::log10(power_want / power_got), -20.0, 20.0); weight = 1; }
                    if (weight > 0) shift[k] += sum / weight / static_cast<double>(seeds);
                }
            }
            for (std::size_t k = 0; k < s.noises.size(); ++k) for (se::Point& p : s.noises[k].env) p.db += 0.8 * shift[k];
        }
        for (se::Noise& n : s.noises) for (se::Point& p : n.env) p.db = std::max(-100.0, p.db);
    };
    build(0);
    int blows = 0;
    report.crackle = spikiness(left, &blows);
    if (!s.noises.empty() && report.crackle > 1.5 && blows >= 10) {  // crackle: the density whose spikes measure alike
        double best = 1e9, chosen = 0;
        for (const double density : {0.0, 12000.0, 6000.0, 3000.0, 1500.0, 700.0, 350.0, 150.0}) {
            build(density);
            se::Sound only = s;
            only.tones.clear();
            double got = 0;
            for (std::uint64_t seed = 1; seed <= 3; ++seed) got += spikiness(se::render_raw(only, kRate, seed)) / 3.0;
            double miss = 3.0 * std::fabs(std::log((3.0 + std::max(0.0, got)) / (3.0 + report.crackle)));
            for (std::uint64_t seed = 1; seed <= 3; ++seed) miss += distance(left, se::render_raw(only, kRate, seed)) / 3.0;
            if (miss < best) { best = miss; chosen = density; }
        }
        build(chosen);
        report.density = chosen;
    }
    // Whatever is there at the very first sample rises within a millisecond, so that no variation clicks.
    auto rises = [](se::Env& env) {
        constexpr double kRise = 0.001;
        if (env.front().t >= kRise || env.front().db <= -60) return;
        const double level = se::level_at(env, kRise);
        while (!env.empty() && env.front().t <= kRise) env.erase(env.begin());
        env.insert(env.begin(), {{0, std::min(-60.0, level - 40)}, {kRise, level}});
    };
    for (se::Tone& t : s.tones) rises(t.env);
    for (se::Noise& n : s.noises) rises(n.env);
    const double lead = std::max(0.0, static_cast<double>(a) - static_cast<double>(kLead)) / kRate;  // silence cut off above
    report.noises = static_cast<int>(s.noises.size());
    // Of a few seeds, the one that comes out most like the WAV becomes the recipe's own.
    double best = 1e9;
    const double loud = look(x).loud;
    std::uint64_t own = 1;
    for (s.seed = 1; s.seed <= 12; ++s.seed) {
        const std::vector<float> made = se::render(s, kRate);
        Samples y(made.begin(), made.end());
        for (double& v : y) v /= s.peak;
        const double miss = distance(x, y) + 0.7 * std::fabs(look(y).loud - loud);
        if (miss < best) { best = miss; own = s.seed; }
    }
    s.seed = own;
    for (se::Tone& t : s.tones) t.at += lead;
    for (se::Noise& n : s.noises) n.at += lead;
    s.length += lead;
    miss_out = best + 0.02 * static_cast<double>(s.tones.size());
    return s;
}

inline se::Sound from_wav(const Samples& x, const std::string& name, int most_tones, Report& report) {
    Report other;
    double miss = 0, other_miss = 0;
    const se::Sound a = from_wav_once(x, name, most_tones, false, report, miss);
    if (look(x).fall > 0.30) return a;
    const se::Sound b = from_wav_once(x, name, most_tones, true, other, other_miss);
    if (other_miss >= miss) return a;
    report = other;
    return b;
}

inline std::string text_of(const se::Sound& s) {
    auto num = [](double v, int digits) {
        char b[48];
        std::snprintf(b, sizeof b, "%.*f", digits, v);
        std::string t = b;
        if (t.find('.') != std::string::npos) {
            while (t.back() == '0') t.pop_back();
            if (t.back() == '.') t.pop_back();
        }
        return t == "-0" ? std::string("0") : t;
    };
    auto env = [&](const se::Env& e) {
        std::string t = " env=";
        double before = -1;
        for (const se::Point& p : e) {
            const double ms = std::max(before, std::round(p.t * 10000.0) / 10.0);
            t += (before < 0 ? "" : ",") + num(ms, 1) + ":" + num(p.db, 1);
            before = ms;
        }
        return t;
    };
    std::string out = "sound " + s.name + " length=" + num(s.length * 1000, 1) + " peak=" + num(s.peak, 3) + " seed=" + std::to_string(s.seed) + "\n";
    for (const se::Tone& t : s.tones) {
        out += "tone hz=" + num(t.hz, 2);
        if (t.at > 0) out += " at=" + num(t.at * 1000, 1);
        if (t.wander > 0) out += " wander=" + num(t.wander, 1);
        if (t.flutter > 0) out += " flutter=" + num(t.flutter, 1);
        if (t.phase > 0) out += " phase=" + num(t.phase, 3);
        out += env(t.env) + "\n";
    }
    for (const se::Noise& n : s.noises) {
        out += "noise lo=" + num(n.lo, 0) + " hi=" + num(n.hi, 0);
        if (n.at > 0) out += " at=" + num(n.at * 1000, 1);
        if (n.density > 0) out += " density=" + num(n.density, 0);
        if (n.group > 0) out += " group=" + std::to_string(n.group);
        out += env(n.env) + "\n";
    }
    return out;
}

}  // namespace fit
