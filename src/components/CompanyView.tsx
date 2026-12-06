import React, { useEffect, useState } from 'react';
import { Building2, Check, Save } from 'lucide-react';
import {
  BRAZILIAN_UFS,
  CompanyProfile,
  FIELD_LIMITS,
  TAX_REGIMES,
  TaxRegime,
} from '../types/finance';
import { saveCompanyProfile } from '../services/firestoreService';
import { maskCEP, maskCNPJ, maskPhone } from '../utils/format';

interface CompanyViewProps {
  uid: string;
  company: CompanyProfile | null;
}

export function CompanyView({ uid, company }: CompanyViewProps) {
  const [razaoSocial, setRazaoSocial] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [inscricaoEstadual, setInscricaoEstadual] = useState('');
  const [inscricaoMunicipal, setInscricaoMunicipal] = useState('');
  const [regimeTributario, setRegimeTributario] = useState<TaxRegime>('Simples Nacional');
  const [cep, setCep] = useState('');
  const [logradouro, setLogradouro] = useState('');
  const [numero, setNumero] = useState('');
  const [complemento, setComplemento] = useState('');
  const [bairro, setBairro] = useState('');
  const [cidade, setCidade] = useState('');
  const [uf, setUf] = useState('SP');
  const [telefone, setTelefone] = useState('');
  const [emailFinanceiro, setEmailFinanceiro] = useState('');
  const [site, setSite] = useState('');
  const [responsavelLegal, setResponsavelLegal] = useState('');
  const [contadorResponsavel, setContadorResponsavel] = useState('');
  const [observacoesPdf, setObservacoesPdf] = useState('');

  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!company) return;
    setRazaoSocial(company.razaoSocial || '');
    setNomeFantasia(company.nomeFantasia || '');
    setCnpj(company.cnpj || '');
    setInscricaoEstadual(company.inscricaoEstadual || '');
    setInscricaoMunicipal(company.inscricaoMunicipal || '');
    setRegimeTributario(company.regimeTributario || 'Simples Nacional');
    setCep(company.cep || '');
    setLogradouro(company.logradouro || '');
    setNumero(company.numero || '');
    setComplemento(company.complemento || '');
    setBairro(company.bairro || '');
    setCidade(company.cidade || '');
    setUf(company.uf || 'SP');
    setTelefone(company.telefone || '');
    setEmailFinanceiro(company.emailFinanceiro || '');
    setSite(company.site || '');
    setResponsavelLegal(company.responsavelLegal || '');
    setContadorResponsavel(company.contadorResponsavel || '');
    setObservacoesPdf(company.observacoesPdf || '');
  }, [company]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSavedSuccess(false);

    if (!razaoSocial.trim()) {
      setErrorMsg('A Razão Social é obrigatória.');
      return;
    }

    setSaving(true);
    try {
      await saveCompanyProfile(
        uid,
        {
          razaoSocial: razaoSocial.trim(),
          nomeFantasia: nomeFantasia.trim(),
          cnpj: cnpj.trim(),
          inscricaoEstadual: inscricaoEstadual.trim(),
          inscricaoMunicipal: inscricaoMunicipal.trim(),
          regimeTributario,
          cep: cep.trim(),
          logradouro: logradouro.trim(),
          numero: numero.trim(),
          complemento: complemento.trim(),
          bairro: bairro.trim(),
          cidade: cidade.trim(),
          uf,
          telefone: telefone.trim(),
          emailFinanceiro: emailFinanceiro.trim(),
          site: site.trim(),
          responsavelLegal: responsavelLegal.trim(),
          contadorResponsavel: contadorResponsavel.trim(),
          observacoesPdf: observacoesPdf.trim(),
        },
        Boolean(company)
      );
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao salvar cadastro da empresa.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-slate-700" />
            Cadastro Completo da Empresa
          </h2>
          <p className="text-xs text-slate-500">
            Os dados cadastrados aqui compõem automaticamente o cabeçalho e o rodapé dos relatórios exportados em PDF
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
            {errorMsg}
          </div>
        )}
        {savedSuccess && (
          <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
            <Check className="w-4 h-4" />
            Cadastro empresarial salvo com sucesso.
          </div>
        )}

        {/* Section 1: Identification */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
            01. Identificação Jurídica e Fiscal
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Razão Social *
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.company.razaoSocial}
                value={razaoSocial}
                onChange={(e) => setRazaoSocial(e.target.value)}
                placeholder="Ex.: Construtora Modelo Engenharia Ltda."
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Nome Fantasia
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.company.nomeFantasia}
                value={nomeFantasia}
                onChange={(e) => setNomeFantasia(e.target.value)}
                placeholder="Ex.: Modelo Engenharia"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                CNPJ
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.company.cnpj}
                value={cnpj}
                onChange={(e) => setCnpj(maskCNPJ(e.target.value))}
                placeholder="00.000.000/0001-00"
                className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Regime Tributário
              </label>
              <select
                value={regimeTributario}
                onChange={(e) => setRegimeTributario(e.target.value as TaxRegime)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {TAX_REGIMES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Inscrição Estadual (IE)
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.company.inscricaoEstadual}
                value={inscricaoEstadual}
                onChange={(e) => setInscricaoEstadual(e.target.value)}
                placeholder="Isento ou número"
                className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Inscrição Municipal (IM)
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.company.inscricaoMunicipal}
                value={inscricaoMunicipal}
                onChange={(e) => setInscricaoMunicipal(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Address */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
            02. Endereço Comercial
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                CEP
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.company.cep}
                value={cep}
                onChange={(e) => setCep(maskCEP(e.target.value))}
                placeholder="00000-000"
                className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Logradouro (Rua / Avenida)
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.company.logradouro}
                value={logradouro}
                onChange={(e) => setLogradouro(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="md:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Número
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.company.numero}
                value={numero}
                onChange={(e) => setNumero(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Complemento
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.company.complemento}
                value={complemento}
                onChange={(e) => setComplemento(e.target.value)}
                placeholder="Sala, Conj., Galpão"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Bairro
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.company.bairro}
                value={bairro}
                onChange={(e) => setBairro(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="md:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Cidade
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.company.cidade}
                value={cidade}
                onChange={(e) => setCidade(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="md:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                UF
              </label>
              <select
                value={uf}
                onChange={(e) => setUf(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {BRAZILIAN_UFS.map((stateCode) => (
                  <option key={stateCode} value={stateCode}>
                    {stateCode}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Section 3: Contacts & PDF settings */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
            03. Contatos, Responsáveis e Rodapé de Relatórios
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Telefone / WhatsApp
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.company.telefone}
                value={telefone}
                onChange={(e) => setTelefone(maskPhone(e.target.value))}
                placeholder="(11) 99999-9999"
                className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                E-mail Financeiro
              </label>
              <input
                type="email"
                maxLength={FIELD_LIMITS.company.emailFinanceiro}
                value={emailFinanceiro}
                onChange={(e) => setEmailFinanceiro(e.target.value)}
                placeholder="financeiro@empresa.com.br"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Site
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.company.site}
                value={site}
                onChange={(e) => setSite(e.target.value)}
                placeholder="www.empresa.com.br"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Responsável Legal / Diretor
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.company.responsavelLegal}
                value={responsavelLegal}
                onChange={(e) => setResponsavelLegal(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Contabilidade / Contador Responsável
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.company.contadorResponsavel}
                value={contadorResponsavel}
                onChange={(e) => setContadorResponsavel(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Observações Padrão nos Relatórios PDF
              </label>
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.company.observacoesPdf}
                value={observacoesPdf}
                onChange={(e) => setObservacoesPdf(e.target.value)}
                placeholder="Texto exibido ao final dos relatórios mensais e comparativos exportados em PDF..."
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvando Cadastro...' : 'Salvar Cadastro da Empresa'}
          </button>
        </div>
      </form>
    </div>
  );
}
